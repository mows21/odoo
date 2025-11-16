/**
 * Activity Feed Dashboard Component
 *
 * Real-time activity feed showing granular visibility across all departments
 * Works with Shopify, Katana MRP, Pipedrive, ShipStation, QuickBooks
 */

import React, { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Activity {
  id: string;
  department_name: string;
  department_code: string;
  department_color: string;
  category: string;
  action: string;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  actor_type: string;
  actor_name: string;
  actor_avatar?: string;
  subject_type: string;
  subject_id: string;
  subject_name: string;
  title: string;
  description?: string;
  metadata?: any;
  platform: string;
  occurred_at: string;
  read_by: string[];
}

export function ActivityFeedDashboard({ userId }: { userId: string }) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [filter, setFilter] = useState<{
    department?: string;
    category?: string;
    priority?: string;
  }>({});
  const [loading, setLoading] = useState(true);

  // Load initial activities
  useEffect(() => {
    loadActivities();
  }, [filter]);

  // Subscribe to real-time updates
  useEffect(() => {
    const channel = supabase
      .channel('activities')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activities',
        },
        (payload) => {
          console.log('New activity:', payload.new);
          setActivities((prev) => [payload.new as Activity, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function loadActivities() {
    setLoading(true);

    let query = supabase
      .from('recent_activities')
      .select('*')
      .order('occurred_at', { ascending: false })
      .limit(50);

    if (filter.department) {
      query = query.eq('department_code', filter.department);
    }
    if (filter.category) {
      query = query.eq('category', filter.category);
    }
    if (filter.priority) {
      query = query.eq('priority', filter.priority);
    }

    const { data, error } = await query;

    if (error) {
      console.error('Error loading activities:', error);
    } else {
      setActivities(data as Activity[]);
    }

    setLoading(false);
  }

  async function markAsRead(activityId: string) {
    const { error } = await supabase
      .from('activities')
      .update({ read_by: [...(activities.find(a => a.id === activityId)?.read_by || []), userId] })
      .eq('id', activityId);

    if (!error) {
      setActivities(prev =>
        prev.map(a =>
          a.id === activityId ? { ...a, read_by: [...a.read_by, userId] } : a
        )
      );
    }
  }

  function getActionIcon(category: string, action: string): string {
    const icons: Record<string, Record<string, string>> = {
      order: {
        created: '🛒',
        updated: '📝',
        completed: '✅',
        cancelled: '❌',
      },
      shipment: {
        created: '📦',
        shipped: '🚚',
        in_transit: '🚛',
        delivered: '✅',
      },
      manufacturing: {
        created: '🏭',
        in_progress: '⚙️',
        completed: '✅',
      },
      purchase: {
        created: '🛒',
        sent: '📧',
        in_transit: '🚚',
        received: '✅',
      },
      inventory: {
        updated: '📊',
        low_stock: '⚠️',
      },
    };

    return icons[category]?.[action] || '📌';
  }

  function getPriorityBadge(priority: string) {
    const colors = {
      low: 'bg-gray-100 text-gray-600',
      normal: 'bg-blue-100 text-blue-600',
      high: 'bg-orange-100 text-orange-600',
      urgent: 'bg-red-100 text-red-600',
    };

    return (
      <span className={`px-2 py-1 rounded text-xs font-medium ${colors[priority as keyof typeof colors]}`}>
        {priority.toUpperCase()}
      </span>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar - Filters */}
      <div className="w-64 bg-white border-r border-gray-200 p-4">
        <h2 className="text-lg font-bold mb-4">Activity Feed</h2>

        {/* Department Filter */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Department
          </label>
          <select
            className="w-full border border-gray-300 rounded px-3 py-2"
            value={filter.department || ''}
            onChange={(e) => setFilter({ ...filter, department: e.target.value || undefined })}
          >
            <option value="">All Departments</option>
            <option value="shipping">📦 Shipping</option>
            <option value="manufacturing">🏭 Manufacturing</option>
            <option value="sales">💼 Sales</option>
            <option value="purchasing">🛒 Purchasing</option>
            <option value="inventory">📊 Inventory</option>
            <option value="quality">✅ Quality</option>
          </select>
        </div>

        {/* Category Filter */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Category
          </label>
          <select
            className="w-full border border-gray-300 rounded px-3 py-2"
            value={filter.category || ''}
            onChange={(e) => setFilter({ ...filter, category: e.target.value || undefined })}
          >
            <option value="">All Categories</option>
            <option value="order">Orders</option>
            <option value="shipment">Shipments</option>
            <option value="manufacturing">Manufacturing</option>
            <option value="purchase">Purchase Orders</option>
            <option value="inventory">Inventory</option>
          </select>
        </div>

        {/* Priority Filter */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Priority
          </label>
          <select
            className="w-full border border-gray-300 rounded px-3 py-2"
            value={filter.priority || ''}
            onChange={(e) => setFilter({ ...filter, priority: e.target.value || undefined })}
          >
            <option value="">All Priorities</option>
            <option value="urgent">🔴 Urgent</option>
            <option value="high">🟠 High</option>
            <option value="normal">🟢 Normal</option>
            <option value="low">⚪ Low</option>
          </select>
        </div>

        <button
          onClick={loadActivities}
          className="w-full bg-blue-600 text-white rounded py-2 hover:bg-blue-700"
        >
          Refresh
        </button>
      </div>

      {/* Main Feed */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto p-6">
          <h1 className="text-2xl font-bold mb-6">Department Activities</h1>

          {loading ? (
            <div className="text-center py-12">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
              <p className="text-gray-500 mt-4">Loading activities...</p>
            </div>
          ) : activities.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
              <p className="text-gray-500">No activities found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {activities.map((activity) => {
                const isRead = activity.read_by?.includes(userId);

                return (
                  <div
                    key={activity.id}
                    className={`bg-white rounded-lg border ${
                      isRead ? 'border-gray-200' : 'border-blue-300 shadow-md'
                    } p-4 hover:shadow-lg transition-shadow cursor-pointer`}
                    onClick={() => !isRead && markAsRead(activity.id)}
                  >
                    <div className="flex items-start gap-4">
                      {/* Icon */}
                      <div className="text-3xl">
                        {getActionIcon(activity.category, activity.action)}
                      </div>

                      {/* Content */}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          {/* Department badge */}
                          <span
                            className="px-2 py-1 rounded text-xs font-medium text-white"
                            style={{ backgroundColor: activity.department_color }}
                          >
                            {activity.department_name}
                          </span>

                          {/* Priority */}
                          {getPriorityBadge(activity.priority)}

                          {/* Platform */}
                          <span className="text-xs text-gray-500">
                            via {activity.platform}
                          </span>

                          {/* Time */}
                          <span className="text-xs text-gray-400 ml-auto">
                            {new Date(activity.occurred_at).toLocaleString()}
                          </span>
                        </div>

                        <h3 className="font-semibold text-gray-900 mb-1">
                          {activity.title}
                        </h3>

                        {activity.description && (
                          <p className="text-gray-600 text-sm mb-2">
                            {activity.description}
                          </p>
                        )}

                        <div className="flex items-center gap-4 text-xs text-gray-500">
                          <span>
                            {activity.actor_type === 'agent' ? '🤖' : '👤'} {activity.actor_name}
                          </span>
                          <span>→ {activity.subject_name}</span>
                        </div>

                        {/* Metadata (expandable) */}
                        {activity.metadata && Object.keys(activity.metadata).length > 0 && (
                          <details className="mt-2">
                            <summary className="text-xs text-blue-600 cursor-pointer">
                              Show details
                            </summary>
                            <pre className="text-xs bg-gray-50 p-2 rounded mt-2 overflow-x-auto">
                              {JSON.stringify(activity.metadata, null, 2)}
                            </pre>
                          </details>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Sidebar - Upcoming Deliveries */}
      <div className="w-80 bg-white border-l border-gray-200 p-4 overflow-y-auto">
        <h2 className="text-lg font-bold mb-4">Upcoming Deliveries</h2>
        <UpcomingDeliveriesWidget />
      </div>
    </div>
  );
}

function UpcomingDeliveriesWidget() {
  const [deliveries, setDeliveries] = useState<any[]>([]);

  useEffect(() => {
    loadDeliveries();
  }, []);

  async function loadDeliveries() {
    const { data } = await supabase
      .from('upcoming_deliveries')
      .select('*')
      .limit(10);

    if (data) {
      setDeliveries(data);
    }
  }

  return (
    <div className="space-y-3">
      {deliveries.map((delivery, index) => (
        <div key={index} className="border border-gray-200 rounded-lg p-3">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-lg">
              {delivery.type === 'shipment' ? '📦' : '🚚'}
            </span>
            <span className="font-medium text-sm">{delivery.identifier}</span>
          </div>
          <p className="text-xs text-gray-600 mb-1">{delivery.carrier}</p>
          <div className="flex items-center justify-between text-xs">
            <span className={`px-2 py-1 rounded ${
              delivery.status === 'in_transit' ? 'bg-yellow-100 text-yellow-700' : 'bg-blue-100 text-blue-700'
            }`}>
              {delivery.status}
            </span>
            <span className="text-gray-500">
              {new Date(delivery.estimated_delivery_date).toLocaleDateString()}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}

export default ActivityFeedDashboard;
