export async function sendNotification(notifications, { message, toEmail, actionRoute }) {
  await notifications.insertOne({
    message,
    toEmail,
    actionRoute,
    time: new Date(),
  });
}
