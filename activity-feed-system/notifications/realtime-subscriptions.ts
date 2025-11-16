/**
 * Real-time Notification System
 *
 * Uses Supabase Realtime to push notifications instantly to connected clients
 * Supports in-app, email, SMS, and Slack channels
 */

import { createClient, RealtimeChannel } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';
import twilio from 'twilio';

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export class RealtimeNotificationSystem {
  private channels: Map<string, RealtimeChannel> = new Map();
  private emailTransporter: nodemailer.Transporter;
  private twilioClient: any;

  constructor() {
    // Email setup (using Gmail as example)
    this.emailTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },
    });

    // SMS setup (Twilio)
    if (process.env.TWILIO_ACCOUNT_SID) {
      this.twilioClient = twilio(
        process.env.TWILIO_ACCOUNT_SID,
        process.env.TWILIO_AUTH_TOKEN
      );
    }
  }

  /**
   * Subscribe to activity feed for a user
   */
  subscribeToActivities(userId: string, callback: (activity: any) => void) {
    const channelName = `activities:user:${userId}`;

    // Create channel if it doesn't exist
    if (!this.channels.has(channelName)) {
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'activities',
            filter: `department_id=in.(${this.getUserDepartments(userId)})`,
          },
          (payload) => {
            console.log(`New activity for user ${userId}:`, payload.new);
            callback(payload.new);
          }
        )
        .subscribe();

      this.channels.set(channelName, channel);
    }

    return () => this.unsubscribe(channelName);
  }

  /**
   * Subscribe to notifications for a user
   */
  subscribeToNotifications(userId: string, callback: (notification: any) => void) {
    const channelName = `notifications:user:${userId}`;

    if (!this.channels.has(channelName)) {
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'notifications',
            filter: `user_id=eq.${userId}`,
          },
          async (payload) => {
            console.log(`New notification for user ${userId}:`, payload.new);

            // Deliver via appropriate channel
            await this.deliverNotification(payload.new);

            callback(payload.new);
          }
        )
        .subscribe();

      this.channels.set(channelName, channel);
    }

    return () => this.unsubscribe(channelName);
  }

  /**
   * Subscribe to shipment tracking updates
   */
  subscribeToShipmentTracking(trackingNumber: string, callback: (event: any) => void) {
    const channelName = `shipment:${trackingNumber}`;

    if (!this.channels.has(channelName)) {
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'shipments',
            filter: `tracking_number=eq.${trackingNumber}`,
          },
          (payload) => {
            console.log(`Shipment update for ${trackingNumber}:`, payload.new);
            callback(payload.new);
          }
        )
        .subscribe();

      this.channels.set(channelName, channel);
    }

    return () => this.unsubscribe(channelName);
  }

  /**
   * Subscribe to purchase order updates (for receivers)
   */
  subscribeToPurchaseOrders(callback: (po: any) => void) {
    const channelName = `purchase-orders`;

    if (!this.channels.has(channelName)) {
      const channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'purchase_orders',
            filter: `status=eq.in_transit`,
          },
          (payload) => {
            console.log(`Purchase order update:`, payload.new);
            callback(payload.new);
          }
        )
        .subscribe();

      this.channels.set(channelName, channel);
    }

    return () => this.unsubscribe(channelName);
  }

  /**
   * Deliver notification via appropriate channel
   */
  private async deliverNotification(notification: any) {
    const { user_id, channel, title, message, action_url } = notification;

    // Get user details
    const { data: user } = await supabase
      .from('users')
      .select('*, notification_preferences')
      .eq('id', user_id)
      .single();

    if (!user) return;

    switch (channel) {
      case 'email':
        if (user.notification_preferences?.email) {
          await this.sendEmail(user.email, title, message, action_url);
        }
        break;

      case 'sms':
        if (user.notification_preferences?.sms && user.phone) {
          await this.sendSMS(user.phone, `${title}: ${message}`);
        }
        break;

      case 'slack':
        if (user.notification_preferences?.slack) {
          await this.sendSlack(user.slack_webhook, title, message, action_url);
        }
        break;

      case 'in_app':
        // Already handled by real-time subscription
        break;
    }

    // Mark as sent
    await supabase
      .from('notifications')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', notification.id);
  }

  /**
   * Send email notification
   */
  private async sendEmail(to: string, subject: string, body: string, actionUrl?: string) {
    try {
      const html = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2>${subject}</h2>
          <p>${body}</p>
          ${actionUrl ? `<a href="${process.env.APP_URL}${actionUrl}" style="display: inline-block; padding: 10px 20px; background: #3B82F6; color: white; text-decoration: none; border-radius: 5px;">View Details</a>` : ''}
        </div>
      `;

      await this.emailTransporter.sendMail({
        from: process.env.EMAIL_FROM || 'notifications@company.com',
        to,
        subject,
        html,
      });

      console.log(`✓ Email sent to ${to}`);
    } catch (error) {
      console.error(`✗ Failed to send email to ${to}:`, error);
    }
  }

  /**
   * Send SMS notification
   */
  private async sendSMS(to: string, message: string) {
    if (!this.twilioClient) {
      console.warn('Twilio not configured, skipping SMS');
      return;
    }

    try {
      await this.twilioClient.messages.create({
        body: message,
        from: process.env.TWILIO_PHONE_NUMBER,
        to,
      });

      console.log(`✓ SMS sent to ${to}`);
    } catch (error) {
      console.error(`✗ Failed to send SMS to ${to}:`, error);
    }
  }

  /**
   * Send Slack notification
   */
  private async sendSlack(webhookUrl: string, title: string, message: string, actionUrl?: string) {
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: title,
          blocks: [
            {
              type: 'header',
              text: {
                type: 'plain_text',
                text: title,
              },
            },
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: message,
              },
            },
            ...(actionUrl
              ? [
                  {
                    type: 'actions',
                    elements: [
                      {
                        type: 'button',
                        text: {
                          type: 'plain_text',
                          text: 'View Details',
                        },
                        url: `${process.env.APP_URL}${actionUrl}`,
                      },
                    ],
                  },
                ]
              : []),
          ],
        }),
      });

      if (response.ok) {
        console.log(`✓ Slack notification sent`);
      }
    } catch (error) {
      console.error(`✗ Failed to send Slack notification:`, error);
    }
  }

  /**
   * Unsubscribe from a channel
   */
  private async unsubscribe(channelName: string) {
    const channel = this.channels.get(channelName);
    if (channel) {
      await supabase.removeChannel(channel);
      this.channels.delete(channelName);
      console.log(`Unsubscribed from ${channelName}`);
    }
  }

  /**
   * Get department IDs for a user (helper)
   */
  private async getUserDepartments(userId: string): Promise<string> {
    const { data: user } = await supabase
      .from('users')
      .select('department_id')
      .eq('id', userId)
      .single();

    return user?.department_id || '';
  }

  /**
   * Broadcast system-wide announcement
   */
  async broadcastAnnouncement(title: string, message: string, priority: 'low' | 'normal' | 'high') {
    const { data: users } = await supabase.from('users').select('id');

    if (users) {
      for (const user of users) {
        await supabase.from('notifications').insert({
          user_id: user.id,
          title,
          message,
          channel: 'in_app',
          priority,
        });
      }
    }

    console.log(`✓ Announcement broadcast to ${users?.length} users`);
  }
}

// Export singleton
export const notificationSystem = new RealtimeNotificationSystem();

/**
 * Example usage in a Next.js component:
 *
 * ```typescript
 * import { notificationSystem } from './notifications/realtime-subscriptions';
 *
 * useEffect(() => {
 *   const unsubscribe = notificationSystem.subscribeToActivities(
 *     userId,
 *     (activity) => {
 *       // Update UI with new activity
 *       setActivities(prev => [activity, ...prev]);
 *     }
 *   );
 *
 *   return unsubscribe;
 * }, [userId]);
 * ```
 */
