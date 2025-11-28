import React, { useState, useEffect, useRef, Suspense } from 'react';
import { motion, useInView } from 'framer-motion';
import { assistantService } from '@/lib/assistant';
import type { SessionInfo } from '../../worker/types';
import { Skeleton } from '@/components/ui/skeleton';
interface ChartData {
  name: string;
  messages: number;
}
const COLORS = ['hsl(var(--primary))', 'hsl(24, 94%, 50%)', 'hsl(246, 76%, 60%)'];
const LazyChart = React.lazy(() =>
  import('recharts').then(recharts => {
    const ChartComponent = ({ data, colors }: { data: ChartData[], colors: string[] }) => (
      <recharts.ResponsiveContainer width="100%" height={120}>
        <recharts.BarChart data={data} margin={{ top: 5, right: 5, left: -25, bottom: 5 }}>
          <recharts.XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
          <recharts.YAxis stroke="hsl(var(--muted-foreground))" fontSize={10} tickLine={false} axisLine={false} />
          <recharts.Tooltip
            cursor={{ fill: 'hsl(var(--accent))' }}
            contentStyle={{
              background: 'hsl(var(--background))',
              border: '1px solid hsl(var(--border))',
              borderRadius: 'var(--radius)',
            }}
          />
          <recharts.Bar dataKey="messages" radius={[4, 4, 0, 0]}>
            {data.map((entry, index) => (
              <recharts.Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
            ))}
          </recharts.Bar>
        </recharts.BarChart>
      </recharts.ResponsiveContainer>
    );
    return { default: ChartComponent };
  })
);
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
          <LazyChart data={data} colors={COLORS} />
        )}
      </Suspense>
    </motion.div>
  );
}