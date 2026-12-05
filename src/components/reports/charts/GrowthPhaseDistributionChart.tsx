
import { BarChart, Bar, XAxis, YAxis, Cell, ResponsiveContainer, Tooltip, LabelList } from 'recharts';

interface GrowthPhaseProps {
  anagen?: number;
  catagen?: number;
  telogen?: number;
}

export const GrowthPhaseDistributionChart = ({ 
  anagen, 
  catagen, 
  telogen 
}: GrowthPhaseProps) => {
  // Check if we have valid data
  if (anagen === undefined || catagen === undefined || telogen === undefined) {
    return (
      <div className="h-[240px] flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-gray-500">No growth phase data available.</p>
      </div>
    );
  }
  
  // Format data for the chart
  const data = [
    { name: 'Anagen', value: anagen, color: '#3B82F6' }, // Growing - blue
    { name: 'Catagen', value: catagen, color: '#F59E0B' }, // Transitional - amber
    { name: 'Telogen', value: telogen, color: '#D97706' }  // Resting - darker amber
  ];

  return (
    <div className="h-[240px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
        >
          <XAxis type="number" domain={[0, 100]} tickFormatter={(value) => `${value}%`} />
          <YAxis type="category" dataKey="name" tick={{ fill: '#666' }} width={70} />
          <Tooltip
            formatter={(value) => [`${value}%`, 'Percentage']}
            contentStyle={{
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              borderColor: '#ddd',
              borderRadius: '4px',
            }}
          />
          <Bar 
            dataKey="value" 
            radius={[0, 4, 4, 0]}
            barSize={30}
          >
            {data.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
            <LabelList 
              dataKey="value" 
              position="right" 
              formatter={(value: number) => `${value}%`} 
              style={{ fill: '#333', fontWeight: 'bold' }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};
