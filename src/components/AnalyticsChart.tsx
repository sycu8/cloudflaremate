import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { motion } from 'framer-motion';
import { assistantService } from '@/lib/assistant';
import type { SessionInfo } from '../../worker/types';
import { Skeleton } from '@/components/ui/skeleton';
interface AnalyticsChartProps {
  sessions: SessionInfo[];
}
interface ChartData {
  name: string;
  messages: number;
}
const COLORS = ['hsl(var(--primary))', 'hsl(24, 94%, 50%)', 'hsl(246, 76%, 60%)'];
export function AnalyticsChart({ sessions }: AnalyticsChartProps) {
  const [data, setData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const topSessions = sessions.slice(0, 10);
      const chartData = await Promise.all(
        topSessions.map(async (session) => {
          const count = await assistantService.getSessionMessageCount(session.id);
          return {
            name: session.title.substring(0, 15) + (session.title.length > 15 ? '...' : ''),
            messages: count,
          };
        })
      );
      setData(chartData.filter(d => d.messages > 0));
      setLoading(false);
    };
    if (sessions.length > 0) {
      fetchData();
    } else {
      setData([]);
      setLoading(false);
    }
  }, [sessions]);
  if (loading) {
    return <div className="p-3"><Skeleton className="h-32 w-full" /></div>;
  }
  if (data.length === 0) {
    return null;
  }
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 150 }}
      transition={{ duration: 0.5, ease: 'easeInOut' }}
      className="p-2"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
          <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: 'hsl(var(--accent))' }}
            contentStyle={{
              background: 'hsl(var(--background))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 'var(--radius)',
            }}
          />
          <Bar dataKey="messages" radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </motion.div>
  );
}