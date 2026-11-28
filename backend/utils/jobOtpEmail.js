import sendEmail from './sendEmail.js';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildOtpEmailHtml({ requesterName, workerName, taskTitle, stage, otp }) {
  const isStart = stage === 'start';
  const heading = isStart ? 'Work Start Verification' : 'Job Completion Verification';
  const intro = isStart
    ? 'Your service provider has arrived and requested verification to officially begin the work.'
    : 'Your service provider has indicated that the assigned work has been completed and has requested completion verification.';
  const instruction = isStart
    ? 'Please share the following OTP with your service provider to confirm the commencement of the service.'
    : 'Please share the following OTP with your service provider to confirm completion of the service.';
  const otpLabel = isStart ? 'Your Start Verification OTP' : 'Your Completion Verification OTP';
  const footerExtra = isStart
    ? 'For your security, do not share this code with anyone other than your assigned service provider.'
    : 'Once the completion is verified, you will be able to review your service provider and officially close the task.';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F6F9F8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1E1B16;">
  <div style="width:100%;padding:32px 12px;background-color:#F6F9F8;">
    <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #DCE7E4;box-shadow:0 4px 14px rgba(14,92,86,0.06);">
      <div style="background:#0E5C56;padding:24px 32px;color:#FFFFFF;">
        <h1 style="margin:0;font-size:21px;font-weight:700;color:#FFFFFF;">HireHelper</h1>
        <div style="margin-top:4px;font-size:11px;letter-spacing:0.08em;text-transform:uppercase;color:#DDEBE9;">
          ${escapeHtml(heading)}
        </div>
      </div>
      <div style="padding:32px;">
        <p style="margin:0 0 16px;font-size:16px;font-weight:600;color:#0A413D;">
          Hello ${escapeHtml(requesterName || 'there')},
        </p>
        <div style="display:inline-block;background:#DDEBE9;color:#0A413D;font-size:12px;font-weight:600;padding:4px 10px;border-radius:6px;margin-bottom:16px;">
          Task: ${escapeHtml(taskTitle)} · Provider: ${escapeHtml(workerName || 'Assigned Worker')}
        </div>
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#2D3748;">
          ${escapeHtml(intro)}
        </p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#2D3748;">
          ${escapeHtml(instruction)}
        </p>
        <div style="background:#ECFDF5;border:1.5px solid #A7F3D0;border-radius:12px;padding:18px 20px;text-align:center;margin:20px 0;">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#065F46;margin-bottom:8px;">
            ${escapeHtml(otpLabel)}
          </div>
          <div style="font-family:'Courier New',monospace;font-size:32px;font-weight:800;letter-spacing:8px;color:#064E3B;">
            ${escapeHtml(otp)}
          </div>
        </div>
        <p style="margin:16px 0 8px;font-size:13.5px;line-height:1.6;color:#4A5568;">
          This OTP is valid for <strong>10 minutes</strong> and can be used <strong>only once</strong>.
        </p>
        <p style="margin:0 0 20px;font-size:13.5px;line-height:1.6;color:#4A5568;">
          ${escapeHtml(footerExtra)}
        </p>
        <p style="margin:0;font-size:14px;color:#1E1B16;">
          Thank you for using HireHelper.<br>
          <strong>Regards,<br>HireHelper Team</strong>
        </p>
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();
}

export async function sendJobVerificationOtpEmail({
  requesterEmail,
  requesterName,
  workerName,
  taskTitle,
  stage,
  otp,
}) {
  if (!requesterEmail) {
    throw new Error('Requester does not have a registered email address.');
  }

  const isStart = stage === 'start';
  const subject = isStart
    ? 'HireHelper – Work Start Verification OTP'
    : 'HireHelper – Job Completion Verification OTP';

  const text = isStart
    ? [
        `Hello ${requesterName || ''},`.trim(),
        '',
        'Your service provider has arrived and requested verification to officially begin the work.',
        '',
        'Please share the following OTP with your service provider to confirm the commencement of the service.',
        '',
        `Your Start Verification OTP: ${otp}`,
        '',
        'This OTP is valid for 10 minutes and can be used only once.',
        'For your security, do not share this code with anyone other than your assigned service provider.',
        '',
        'Thank you for using HireHelper.',
        'Regards,',
        'HireHelper Team',
      ].join('\n')
    : [
        `Hello ${requesterName || ''},`.trim(),
        '',
        'Your service provider has indicated that the assigned work has been completed and has requested completion verification.',
        '',
        'Please share the following OTP with your service provider to confirm completion of the service.',
        '',
        `Your Completion Verification OTP: ${otp}`,
        '',
        'This OTP is valid for 10 minutes and can be used only once.',
        'Once the completion is verified, you will be able to review your service provider and officially close the task.',
        '',
        'Thank you for using HireHelper.',
        'Regards,',
        'HireHelper Team',
      ].join('\n');

  const html = buildOtpEmailHtml({
    requesterName,
    workerName,
    taskTitle,
    stage,
    otp,
  });

  await sendEmail({
    to: requesterEmail,
    subject,
    text,
    html,
    suppressDevBodyLog: true,
  });
}

