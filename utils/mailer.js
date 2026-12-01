async function sendStatusEmail({ toEmail, applicantName, targetCountry, visaType, status, rejectionReason }) {
  const subject = `[Immigration System] Visa Application Update (${targetCountry}) - ${status}`;
  let body = `Dear ${applicantName},\n\nYour ${visaType} application for ${targetCountry} has been updated to: ${status}.\n`;

  if (status === 'Rejected' || status === 'Missing Documents') {
    body += `\nReason / Action Required: ${rejectionReason || 'Please log in and re-upload missing documents.'}\n`;
  } else if (status === 'Approved') {
    body += `\nCongratulations! Your visa application has been approved.\n`;
  }

  body += `\nBest regards,\nImmigration Management System (Group 14)`;

  console.log(`[SIMULATED EMAIL] To: ${toEmail} | Subject: ${subject}`);
  return { sent: true, mode: 'SIMULATED', to: toEmail, subject, preview: body };
}

module.exports = { sendStatusEmail };
