import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../utils/api.js";
import "./WorkerSchedule.css";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FULL_DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const DEFAULT_HOURS = DAYS.map((_, day) => ({
  day,
  enabled: day >= 1 && day <= 6,
  start: day === 6 ? "10:00" : "09:00",
  end: day === 6 ? "14:00" : "18:00",
}));

function dateKey(date) {
  const year = date.getFullYear();
  return `${year}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function dateFromKey(key) {
  return new Date(`${key}T12:00:00`);
}
function weekStart(date) {
  const result = new Date(date);
  result.setDate(result.getDate() - result.getDay());
  return result;
}
function shiftDate(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}
function formatClock(value) {
  return value
    ? new Date(value).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      })
    : "";
}
function formatDay(date, options = { day: "numeric" }) {
  return date.toLocaleDateString([], options);
}
function localDateTime(date, time) {
  return `${dateKey(date)}T${time}`;
}
function dateTimeField(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}
function initialTime() {
  const next = new Date();
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return `${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`;
}
function getError(error) {
  return error?.message || "Something went wrong. Please try again.";
}

function ScheduleModal({ title, subtitle, children, onClose }) {
  return (
    <div
      className="ws-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="ws-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          className="ws-modal-close"
          type="button"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
        <p className="ws-eyebrow">My Schedule</p>
        <h2>{title}</h2>
        {subtitle && <p className="ws-modal-subtitle">{subtitle}</p>}
        {children}
      </section>
    </div>
  );
}

export default function WorkerSchedule() {
  const [week, setWeek] = useState(() => weekStart(new Date()));
  const [selectedKey, setSelectedKey] = useState(() => dateKey(new Date()));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [availability, setAvailability] = useState(DEFAULT_HOURS);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(selectedKey);
  const [appointmentStart, setAppointmentStart] = useState(initialTime);
  const [appointmentEnd, setAppointmentEnd] = useState("");

  const weekKey = dateKey(week);
  const timezone = useMemo(
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    [],
  );
  const loadSchedule = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ start: weekKey, timezone });
      const result = await api.get(`/worker/schedule?${query}`);
      setData(result);
      setAvailability(
        result.availability?.length ? result.availability : DEFAULT_HOURS,
      );
    } catch (requestError) {
      setError(getError(requestError));
    } finally {
      setLoading(false);
    }
  }, [weekKey, timezone]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const weekDays = useMemo(
    () => Array.from({ length: 7 }, (_, index) => shiftDate(week, index)),
    [week],
  );
  const selectedDate = dateFromKey(selectedKey);
  const appointments = (data?.appointments || []).filter(
    (job) => dateKey(new Date(job.scheduledStart)) === selectedKey,
  );
  const dayHours = availability.find(
    (item) => item.day === selectedDate.getDay(),
  );
  const selectedFreeSlots =
    data?.freeSlots?.find((slot) => slot.date === selectedKey)?.count ?? 0;
  const goWeek = (amount) => {
    const next = shiftDate(week, amount * 7);
    setWeek(next);
    setSelectedKey(dateKey(shiftDate(next, Math.min(new Date().getDay(), 6))));
  };

  const openAppointmentModal = (job) => {
    setModal({ type: "appointment", job });
    setAppointmentDate(selectedKey);
    setAppointmentStart(initialTime());
    setAppointmentEnd("");
    setModalError("");
  };
  const saveAppointment = async (event) => {
    event.preventDefault();
    setSaving(true);
    setModalError("");
    try {
      const start = new Date(
        localDateTime(dateFromKey(appointmentDate), appointmentStart),
      );
      const end = new Date(
        localDateTime(dateFromKey(appointmentDate), appointmentEnd),
      );
      if (end > new Date(modal.job.deadline)) {
        setModalError("Appointment must end on or before the task deadline.");
        return;
      }
      await api.patch(`/worker/schedule/jobs/${modal.job._id}`, {
        start: start.toISOString(),
        end: end.toISOString(),
      });
      setSelectedKey(appointmentDate);
      const nextWeek = weekStart(dateFromKey(appointmentDate));
      if (dateKey(nextWeek) !== weekKey) setWeek(nextWeek);
      setModal(null);
      await loadSchedule();
    } catch (requestError) {
      setModalError(getError(requestError));
    } finally {
      setSaving(false);
    }
  };
  const saveAvailability = async (event) => {
    event.preventDefault();
    setSaving(true);
    setModalError("");
    try {
      const result = await api.patch("/worker/availability", { availability });
      setAvailability(result.availability);
      setModal(null);
      await loadSchedule();
    } catch (requestError) {
      setModalError(getError(requestError));
    } finally {
      setSaving(false);
    }
  };
  const updateHours = (day, patch) =>
    setAvailability((current) =>
      current.map((item) => (item.day === day ? { ...item, ...patch } : item)),
    );

  if (loading && !data)
    return (
      <div className="ws-page">
        <div className="ws-skeleton ws-skel-title" />
        <div className="ws-skeleton ws-skel-calendar" />
        <div className="ws-skeleton ws-skel-content" />
      </div>
    );
  if (error && !data)
    return (
      <div className="ws-error">
        <div className="ws-error-icon">!</div>
        <h2>Schedule unavailable</h2>
        <p>{error}</p>
        <button type="button" onClick={loadSchedule}>
          Try again
        </button>
      </div>
    );

  return (
    <div className={`ws-page${loading ? " is-loading" : ""}`}>
      <div className="ws-page-heading">
        <div>
          <h1>Weekly schedule</h1>
          <p>Plan your appointments and set the hours you’re available.</p>
        </div>
      </div>

      <div className="ws-layout">
        <main className="ws-main-card">
          <div className="ws-week-heading">
            <div>
              <h2>Appointments</h2>
              <span>
                {week.toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                })}{" "}
                –{" "}
                {shiftDate(week, 6).toLocaleDateString([], {
                  month: "short",
                  day: "numeric",
                })}
              </span>
            </div>
            <div className="ws-week-controls">
              <button
                type="button"
                aria-label="Previous week"
                onClick={() => goWeek(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  const today = new Date();
                  setWeek(weekStart(today));
                  setSelectedKey(dateKey(today));
                }}
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next week"
                onClick={() => goWeek(1)}
              >
                ›
              </button>
            </div>
          </div>

          <div
            className="ws-week-strip"
            role="tablist"
            aria-label="Days of the week"
          >
            {weekDays.map((day) => {
              const key = dateKey(day);
              const hasAppointments = data?.appointments?.some(
                (job) => dateKey(new Date(job.scheduledStart)) === key,
              );
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selectedKey === key}
                  className={`ws-day-tab${selectedKey === key ? " selected" : ""}${dateKey(new Date()) === key ? " today" : ""}`}
                  onClick={() => setSelectedKey(key)}
                >
                  <span>{DAYS[day.getDay()]}</span>
                  <strong>{formatDay(day)}</strong>
                  {hasAppointments && <i aria-label="Has appointments" />}
                </button>
              );
            })}
          </div>

          <section className="ws-day-section">
            <div className="ws-day-heading">
              <div>
                <h3>
                  {selectedDate.toLocaleDateString([], {
                    weekday: "long",
                    day: "numeric",
                    month: "long",
                  })}
                </h3>
              </div>
              <span className="ws-count-pill">
                {appointments.length}{" "}
                {appointments.length === 1 ? "appointment" : "appointments"}
              </span>
            </div>
            {appointments.length ? (
              <div className="ws-appointments">
                {appointments.map((job) => (
                  <article className="ws-appointment" key={job._id}>
                    <div className="ws-appointment-time">
                      <strong>{formatClock(job.scheduledStart)}</strong>
                      <span>→ {formatClock(job.scheduledEnd)}</span>
                    </div>
                    <div className="ws-appointment-info">
                      <h4>{job.title}</h4>
                      <p>
                        {job.postedBy?.name || "Requester"}
                        {job.postedBy?.location
                          ? ` · ${job.postedBy.location}`
                          : job.location
                            ? ` · ${job.location}`
                            : ""}
                      </p>
                      <span className="ws-category">
                        {job.category || "Other"}
                      </span>
                    </div>
                    <span
                      className={`ws-status status-${String(job.status || "")
                        .toLowerCase()
                        .replaceAll(" ", "-")}`}
                    >
                      {job.status || "Scheduled"}
                    </span>
                  </article>
                ))}
              </div>
            ) : (
              <div className="ws-empty">
                <div>◷</div>
                <h4>No scheduled appointments for this day.</h4>
                <p>Booked appointments will appear here.</p>
              </div>
            )}
            {dayHours?.enabled && (
              <div className="ws-free-time">
                <span className="ws-free-marker" />
                <p>
                  <strong>Free time</strong>
                  <span>
                    {dayHours.start} – {dayHours.end} · {selectedFreeSlots} open
                    one-hour {selectedFreeSlots === 1 ? "slot" : "slots"}
                  </span>
                </p>
              </div>
            )}
          </section>
        </main>

        <aside className="ws-side-column">
          <section className="ws-side-card">
            <div className="ws-side-heading">
              <div>
                <p className="ws-eyebrow">Assigned without a time</p>
                <h2>Unscheduled jobs</h2>
              </div>
              <span className="ws-side-count">
                {data?.unscheduledJobs?.length || 0}
              </span>
            </div>
            {data?.unscheduledJobs?.length ? (
              <div className="ws-unscheduled-list">
                {data.unscheduledJobs.map((job) => (
                  <article className="ws-unscheduled-job" key={job._id}>
                    <div className="ws-job-mark">
                      {(job.category || "O")[0]}
                    </div>
                    <div className="ws-job-copy">
                      <h3>{job.title}</h3>
                      <span>{job.category || "Other"}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAppointmentModal(job)}
                    >
                      Set time
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <div className="ws-side-empty">
                All assigned jobs have a time.
              </div>
            )}
          </section>

          <section className="ws-side-card ws-hours-card">
            <div className="ws-side-heading">
              <div>
                <p className="ws-eyebrow">Your working hours</p>
                <h2>Weekly availability</h2>
              </div>
              <button
                className="ws-edit-button"
                type="button"
                onClick={() => {
                  setModal({ type: "availability" });
                  setModalError("");
                }}
              >
                Edit
              </button>
            </div>
            <div className="ws-availability-summary">
              {availability
                .filter((item) => item.enabled)
                .map((item) => (
                  <div key={item.day}>
                    <strong>{DAYS[item.day]}</strong>
                    <span>
                      {item.start} – {item.end}
                    </span>
                  </div>
                ))}
              {availability.every((item) => !item.enabled) && (
                <p>No working hours set.</p>
              )}
            </div>
            <div className="ws-free-slots-total">
              <span className="ws-free-slots-icon">✦</span>
              <span>
                <strong>Free slots this week</strong>
                <small>One-hour blocks during your availability</small>
              </span>
              <b>
                {data?.freeSlots?.reduce((sum, item) => sum + item.count, 0) ??
                  0}
              </b>
            </div>
          </section>
        </aside>
      </div>

      {modal?.type === "appointment" && (
        <ScheduleModal
          title="Set appointment time"
          subtitle={modal.job.title}
          onClose={() => setModal(null)}
        >
          <form className="ws-form" onSubmit={saveAppointment}>
            <label>
              Date
              <input
                type="date"
                value={appointmentDate}
                min={dateKey(new Date())}
                max={dateTimeField(modal.job.deadline).slice(0, 10)}
                onChange={(event) => setAppointmentDate(event.target.value)}
                required
              />
            </label>
            <div className="ws-time-fields">
              <label>
                Start time
                <input
                  type="time"
                  value={appointmentStart}
                  onChange={(event) => setAppointmentStart(event.target.value)}
                  required
                />
              </label>
              <label>
                End time
                <input
                  type="time"
                  value={appointmentEnd}
                  onChange={(event) => setAppointmentEnd(event.target.value)}
                  required
                />
              </label>
            </div>
            {modalError && (
              <p className="ws-form-error" role="alert">
                {modalError}
              </p>
            )}
            <div className="ws-modal-actions">
              <button
                className="ws-button-secondary"
                type="button"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button
                className="ws-button-primary"
                type="submit"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save time"}
              </button>
            </div>
          </form>
        </ScheduleModal>
      )}

      {modal?.type === "availability" && (
        <ScheduleModal
          title="Edit weekly availability"
          subtitle="Set the hours when you accept appointments."
          onClose={() => setModal(null)}
        >
          <form className="ws-form" onSubmit={saveAvailability}>
            <div className="ws-hours-editor">
              {availability.map((item) => (
                <div
                  className={`ws-hours-row${item.enabled ? "" : " off"}`}
                  key={item.day}
                >
                  <strong>{FULL_DAYS[item.day]}</strong>
                  {item.enabled ? (
                    <>
                      <input
                        aria-label={`${FULL_DAYS[item.day]} start time`}
                        type="time"
                        value={item.start}
                        onChange={(event) =>
                          updateHours(item.day, { start: event.target.value })
                        }
                        required
                      />
                      <span>to</span>
                      <input
                        aria-label={`${FULL_DAYS[item.day]} end time`}
                        type="time"
                        value={item.end}
                        onChange={(event) =>
                          updateHours(item.day, { end: event.target.value })
                        }
                        required
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateHours(item.day, { enabled: false })
                        }
                      >
                        Off
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="ws-day-off">Off · no appointments</span>
                      <button
                        type="button"
                        onClick={() => updateHours(item.day, { enabled: true })}
                      >
                        Set hours
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
            {modalError && (
              <p className="ws-form-error" role="alert">
                {modalError}
              </p>
            )}
            <div className="ws-modal-actions">
              <button
                className="ws-button-secondary"
                type="button"
                onClick={() => setModal(null)}
              >
                Cancel
              </button>
              <button
                className="ws-button-primary"
                type="submit"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save availability"}
              </button>
            </div>
          </form>
        </ScheduleModal>
      )}
    </div>
  );
}
