'use client';

import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface Scores {
  technique: number;
  physical: number;
  tactics: number;
  attitude: number;
}

interface ProgressRadarChartProps {
  current: Scores;
  previous?: Scores | null;
  currentLabel?: string;
  previousLabel?: string;
}

export function ProgressRadarChart({
  current,
  previous,
  currentLabel = 'Actual',
  previousLabel = 'Anterior',
}: ProgressRadarChartProps) {
  const data = [
    {
      pillar: 'Técnica',
      actual: current.technique,
      ...(previous ? { anterior: previous.technique } : {}),
    },
    {
      pillar: 'Físico',
      actual: current.physical,
      ...(previous ? { anterior: previous.physical } : {}),
    },
    {
      pillar: 'Táctica',
      actual: current.tactics,
      ...(previous ? { anterior: previous.tactics } : {}),
    },
    {
      pillar: 'Actitud',
      actual: current.attitude,
      ...(previous ? { anterior: previous.attitude } : {}),
    },
  ];

  return (
    <div className="w-full h-64">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart cx="50%" cy="50%" outerRadius="72%" data={data}>
          <PolarGrid stroke="#e2e8f0" />
          <PolarAngleAxis
            dataKey="pillar"
            tick={{ fill: '#334155', fontSize: 12, fontWeight: 600 }}
          />
          <PolarRadiusAxis
            angle={30}
            domain={[0, 10]}
            tickCount={6}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
          />
          {previous && (
            <Radar
              name={previousLabel}
              dataKey="anterior"
              stroke="#94a3b8"
              fill="#cbd5e1"
              fillOpacity={0.35}
              strokeDasharray="4 4"
            />
          )}
          <Radar
            name={currentLabel}
            dataKey="actual"
            stroke="#059669"
            fill="#10b981"
            fillOpacity={0.45}
            strokeWidth={2.5}
          />
          {previous && <Legend wrapperStyle={{ fontSize: 12 }} />}
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
