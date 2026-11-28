import crypto from "crypto";
import Task from "../models/Task.js";
import User from "../models/User.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEFAULT_AVAILABILITY = WEEKDAYS.map((_, day) => ({
  day,
  enabled: day >= 1 && day <= 6,
  start: day === 6 ? "10:00" : "09:00",
  end: day === 6 ? "14:00" : "18:00",
}));
const ACTIVE_STATUSES = ["Assigned", "In Progress", "Awaiting Review"];
const validTime = (value) =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);

async function requireWorker(req, res) {
  const user = await User.findById(req.userId);
  if (!user) {
    res.status(401).json({ message: "Worker account not found." });
    return null;
  }
  if (user.isSuspended) {
    res.status(403).json({ message: "Your account has been suspended." });
    return null;
  }
  if (user.role !== "jobseeker") {
    res
      .status(403)
      .json({ message: "This endpoint is restricted to skilled workers." });
    return null;
  }
  return user;
}

function localDateTimeToUtc(dateKey, time, timeZone) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;
  for (let i = 0; i < 3; i += 1) {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(guess));
    const fields = Object.fromEntries(
      parts.map(({ type, value }) => [type, value]),
    );
    const represented = Date.UTC(
      Number(fields.year),
      Number(fields.month) - 1,
      Number(fields.day),
      Number(fields.hour),
      Number(fields.minute),
    );
    guess += target - represented;
  }
  return new Date(guess);
}

function dateKeyInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const fields = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${fields.year}-${fields.month}-${fields.day}`;
}

function shiftDateKey(key, amount) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount))
    .toISOString()
    .slice(0, 10);
}

export const getWorkerSchedule = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;
    const timeZone =
      typeof req.query.timezone === "string" ? req.query.timezone : "UTC";
    let startKey = req.query.start;
    if (typeof startKey !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startKey)) {
      startKey = dateKeyInTimeZone(new Date(), timeZone);
      const date = new Date(`${startKey}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() - date.getUTCDay());
      startKey = date.toISOString().slice(0, 10);
    }
    try {
      new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    } catch {
      return res
        .status(400)
        .json({ message: "A valid IANA timezone is required." });
    }
    const endKey = shiftDateKey(startKey, 7);
    const from = localDateTimeToUtc(startKey, "00:00", timeZone);
    const to = localDateTimeToUtc(endKey, "00:00", timeZone);
    const [appointments, unscheduledJobs] = await Promise.all([
      Task.find({
        assignedTo: worker._id,
        scheduledStart: { $lt: to },
        scheduledEnd: { $gt: from },
      })
        .sort({ scheduledStart: 1 })
        .populate("postedBy", "name avatarUrl location")
        .lean(),
      Task.find({
        assignedTo: worker._id,
        status: { $in: ACTIVE_STATUSES },
        $or: [{ scheduledStart: null }, { scheduledStart: { $exists: false } }],
      })
        .select("title category status location postedBy")
        .sort({ updatedAt: -1 })
        .populate("postedBy", "name")
        .lean(),
    ]);
    const availability = worker.workerProfile?.availability?.length
      ? worker.workerProfile.availability
      : DEFAULT_AVAILABILITY;
    const freeSlots = [];
    for (let offset = 0; offset < 7; offset += 1) {
      const dateKey = shiftDateKey(startKey, offset);
      const day = new Date(`${dateKey}T12:00:00Z`).getUTCDay();
      const hours = availability.find((item) => item.day === day);
      if (!hours?.enabled) continue;
      const [startHour] = hours.start.split(":").map(Number);
      const [endHour] = hours.end.split(":").map(Number);
      let open = 0;
      for (let hour = startHour; hour < endHour; hour += 1) {
        const slotStart = localDateTimeToUtc(
          dateKey,
          `${String(hour).padStart(2, "0")}:00`,
          timeZone,
        );
        const slotEnd = new Date(slotStart.getTime() + 60 * 60 * 1000);
        if (
          !appointments.some(
            (job) =>
              new Date(job.scheduledStart) < slotEnd &&
              new Date(job.scheduledEnd) > slotStart,
          )
        )
          open += 1;
      }
      freeSlots.push({ date: dateKey, count: open });
    }
    return res.json({
      start: startKey,
      appointments,
      unscheduledJobs,
      availability,
      freeSlots,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || "Unable to load your schedule." });
  }
};

export const getWorkerAvailability = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;
    return res.json({
      availability: worker.workerProfile?.availability?.length
        ? worker.workerProfile.availability
        : DEFAULT_AVAILABILITY,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || "Unable to load availability." });
  }
};

export const updateWorkerAvailability = async (req, res) => {
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;
    const { availability } = req.body || {};
    if (!Array.isArray(availability) || availability.length !== 7)
      return res
        .status(400)
        .json({ message: "Provide availability for all seven days." });
    const seen = new Set();
    for (const day of availability) {
      if (
        !Number.isInteger(day.day) ||
        day.day < 0 ||
        day.day > 6 ||
        seen.has(day.day)
      )
        return res
          .status(400)
          .json({ message: "Each weekday must appear once." });
      seen.add(day.day);
      if (
        typeof day.enabled !== "boolean" ||
        !validTime(day.start) ||
        !validTime(day.end) ||
        (day.enabled && day.end <= day.start)
      ) {
        return res
          .status(400)
          .json({ message: "Enter valid working hours for each enabled day." });
      }
    }
    worker.workerProfile.availability = availability.sort(
      (a, b) => a.day - b.day,
    );
    await worker.save();
    return res.json({ availability: worker.workerProfile.availability });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || "Unable to save availability." });
  }
};

export const setWorkerAppointmentTime = async (req, res) => {
  let lockToken;
  try {
    const worker = await requireWorker(req, res);
    if (!worker) return;
    const { start, end } = req.body || {};
    const startDate = new Date(start);
    const endDate = new Date(end);
    if (
      !start ||
      !end ||
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate <= startDate
    ) {
      return res
        .status(400)
        .json({ message: "Choose a valid start and end time." });
    }
    if (startDate <= new Date())
      return res
        .status(400)
        .json({ message: "Appointment time must be in the future." });
    lockToken = crypto.randomUUID();
    const lock = await User.findOneAndUpdate(
      {
        _id: worker._id,
        $or: [
          { scheduleLockUntil: null },
          { scheduleLockUntil: { $exists: false } },
          { scheduleLockUntil: { $lte: new Date() } },
        ],
      },
      {
        $set: {
          scheduleLockToken: lockToken,
          scheduleLockUntil: new Date(Date.now() + 60_000),
        },
      },
      { new: true },
    );
    if (!lock)
      return res
        .status(409)
        .json({
          message:
            "Another schedule change is being processed. Try again shortly.",
        });
    const task = await Task.findOne({
      _id: req.params.taskId,
      assignedTo: worker._id,
    });
    if (!task)
      return res.status(404).json({ message: "Assigned job not found." });
    if (task.scheduledStart || task.scheduledEnd)
      return res
        .status(409)
        .json({ message: "This job already has an appointment time." });
    const conflict = await Task.findOne({
      _id: { $ne: task._id },
      assignedTo: worker._id,
      status: { $nin: ["Completed", "Closed"] },
      scheduledStart: { $lt: endDate },
      scheduledEnd: { $gt: startDate },
    }).select("title scheduledStart scheduledEnd");
    if (conflict)
      return res
        .status(409)
        .json({
          message: `This overlaps with "${conflict.title}" (${conflict.scheduledStart.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} - ${conflict.scheduledEnd.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}). Pick another time.`,
        });
    const saved = await Task.findOneAndUpdate(
      {
        _id: task._id,
        assignedTo: worker._id,
        $or: [{ scheduledStart: null }, { scheduledStart: { $exists: false } }],
      },
      { $set: { scheduledStart: startDate, scheduledEnd: endDate } },
      { new: true },
    ).populate("postedBy", "name avatarUrl location");
    if (!saved)
      return res
        .status(409)
        .json({ message: "This job already has an appointment time." });
    return res.json({ appointment: saved });
  } catch (error) {
    return res
      .status(500)
      .json({ message: error.message || "Unable to set appointment time." });
  } finally {
    if (lockToken)
      await User.updateOne(
        { _id: req.userId, scheduleLockToken: lockToken },
        { $unset: { scheduleLockToken: 1, scheduleLockUntil: 1 } },
      );
  }
};
