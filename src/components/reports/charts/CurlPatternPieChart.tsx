
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from 'recharts';
import { CurlPatternDistribution } from '@/types/hair-analysis';

interface CurlPatternPieChartProps {
  data?: CurlPatternDistribution[];
}

export const CurlPatternPieChart = ({ data = [] }: CurlPatternPieChartProps) => {
  if (!data || data.length === 0) {
    return (
      <div className="h-[280px] flex items-center justify-center bg-gray-50 rounded-lg">
        <p className="text-gray-500">No curl pattern data available.</p>
      </div>
    );
  }

  // Updated colors to match the screenshot color scheme
  const COLORS = ['#60A5FA', '#34D399', '#FBBF24', '#F87171'];

  // Filter out entries with 0 percentage to avoid clutter
  const filteredData = data.filter(item => item.percentage > 0);

  return (
    <div className="bg-white rounded-lg p-4 h-[280px]">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={filteredData}
            cx="50%"
            cy="45%"
            labelLine={false}
            outerRadius={70}
            fill="#8884d8"
            dataKey="percentage"
            nameKey="type"
            label={({ name, percent }) => `${(percent * 100).toFixed(0)}%`}
          >
            {filteredData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value) => [`${value}%`, 'Percentage']}
            contentStyle={{
              backgroundColor: '#fff',
              borderColor: '#ddd',
              borderRadius: '4px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
            }}
          />
          <Legend 
            layout="horizontal" 
            verticalAlign="bottom" 
            align="center"
            wrapperStyle={{ paddingTop: '10px' }}
            formatter={(value) => <span style={{ color: '#333', fontSize: '11px' }}>{value}</span>}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
};
