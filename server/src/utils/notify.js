import { Notification } from '../models/Notification.js';

/** Creates a notification. Failures are logged but never break the main action. */
export async function notify(userId, type, message, link = '') {
  try {
    await Notification.create({ user: userId, type, message: message.slice(0, 300), link });
  } catch (err) {
    console.error('Failed to create notification:', err.message);
  }
}
