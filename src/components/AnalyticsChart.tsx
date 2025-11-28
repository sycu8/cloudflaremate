import React, { useState, useEffect, useRef, Suspense } from 'react';
import { motion } from 'framer-motion';
import { useInView } from 'framer-motion';
import { assistantService } from '@/lib/assistant';
import type { SessionInfo } from '../../worker/types';
import { Skeleton } from '@/components/ui/skeleton';
const RechartsBarChart = React.lazy(() =>
  import('recharts').then(module => ({
    default: ({ BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell }: any) => (
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={module.data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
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
            {module.data.map((entry: any, index: number) => (
              <Cell key={`cell-${index}`} fill={module.colors[index % module.colors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    )
  }))
);
interface ChartData {
  name: string;
  messages: number;
}
const COLORS = ['hsl(var(--primary))', 'hsl(24, 94%, 50%)', 'hsl(246, 76%, 60%)'];
interface AnalyticsChartProps {
  sessions: SessionInfo[];
}
export function AnalyticsChart({ sessions }: AnalyticsChartProps) {
  const [data, setData] = useState<ChartData[]>([]);
  const [loading, setLoading] = useState(true);
  const ref = useRef(null);
  const isInView = useInView(ref, { once: true });
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      const topSessions = sessions.slice(0, 5);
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
    if (isInView && sessions.length > 0) {
      fetchData();
    } else if (sessions.length === 0) {
      setData([]);
      setLoading(false);
    }
  }, [sessions, isInView]);
  if (sessions.length === 0) {
    return null;
  }
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 150 }}
      transition={{ duration: 0.5, ease: 'easeInOut' }}
      className="p-2"
    >
      <Suspense fallback={<Skeleton className="h-full w-full" />}>
        {loading && <Skeleton className="h-full w-full" />}
        {!loading && data.length > 0 && (
          <RechartsBarChart BarChart={require('recharts').BarChart} Bar={require('recharts').Bar} XAxis={require('recharts').XAxis} YAxis={require('recharts').YAxis} Tooltip={require('recharts').Tooltip} ResponsiveContainer={require('recharts').ResponsiveContainer} Cell={require('recharts').Cell} data={data} colors={COLORS} />
        )}
      </Suspense>
    </motion.div>
  );
}