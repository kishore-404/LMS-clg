import { Brain, TrendingUp, Users, Target, Award, AlertCircle } from 'lucide-react';

export default function AIInsights() {
  // --- Mock Data ---
  const INSIGHTS_DATA = [
    {
      title: 'Student Engagement Analysis',
      icon: Users,
      color: 'bg-blue-500',
      data: [
        { label: 'High Engagement', value: '68%', trend: '+5%' },
        { label: 'Medium Engagement', value: '25%', trend: '+2%' },
        { label: 'Low Engagement', value: '7%', trend: '-3%' },
      ],
    },
    {
      title: 'Teacher Performance Metrics',
      icon: Award,
      color: 'bg-green-500',
      data: [
        { label: 'Avg Response Time', value: '2.3 hrs', trend: '-12%' },
        { label: 'Content Quality', value: '92%', trend: '+7%' },
        { label: 'Student Satisfaction', value: '4.7/5', trend: '+0.3' },
      ],
    },
    {
      title: 'Learning Trends',
      icon: TrendingUp,
      color: 'bg-purple-500',
      data: [
        { label: 'Active Learning Sessions', value: '1,234', trend: '+18%' },
        { label: 'Completion Rate', value: '87%', trend: '+12%' },
        { label: 'Avg Session Duration', value: '45 min', trend: '+8%' },
      ],
    },
    {
      title: 'At-Risk Students',
      icon: AlertCircle,
      color: 'bg-red-500',
      data: [
        { label: 'Requiring Attention', value: '12', trend: '-5' },
        { label: 'Missed Deadlines', value: '8', trend: '-3' },
        { label: 'Low Participation', value: '15', trend: '-7' },
      ],
    },
  ];

  const RECOMMENDATIONS_DATA = [
    {
      title: 'Increase Student Engagement in Mathematics',
      description: 'Students in Grade 10-A show 15% lower engagement in Mathematics compared to other subjects. Consider interactive learning materials.',
      priority: 'high',
    },
    {
      title: 'Teacher Workload Balance',
      description: 'Teacher John Doe is assigned to 8 classes, which is 30% above average. Consider redistributing some classes.',
      priority: 'medium',
    },
    {
      title: 'Event Participation Optimization',
      description: 'Workshop attendance is 40% higher on Fridays. Schedule important events accordingly.',
      priority: 'low',
    },
  ];

  // Fixed data for charts to prevent re-render flickering
  const HEATMAP_DATA = [
    { day: 'Monday', value: 85, width: '85%' },
    { day: 'Tuesday', value: 72, width: '72%' },
    { day: 'Wednesday', value: 90, width: '90%' },
    { day: 'Thursday', value: 65, width: '65%' },
    { day: 'Friday', value: 78, width: '78%' },
  ];

  const SUBJECT_DATA = [
    { name: 'Mathematics', value: 78, width: '78%', color: 'bg-green-500' },
    { name: 'Science', value: 85, width: '85%', color: 'bg-blue-500' },
    { name: 'English', value: 92, width: '92%', color: 'bg-yellow-500' },
    { name: 'History', value: 70, width: '70%', color: 'bg-green-500' },
    { name: 'Computer Science', value: 95, width: '95%', color: 'bg-blue-500' },
  ];

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'border-l-4 border-red-500 bg-red-50';
      case 'medium':
        return 'border-l-4 border-yellow-500 bg-yellow-50';
      case 'low':
        return 'border-l-4 border-blue-500 bg-blue-50';
      default:
        return 'border-l-4 border-gray-500 bg-gray-50';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Brain className="w-8 h-8 text-[#137ec2]" />
        <div>
          <h1 className="text-3xl font-bold text-[#202020]">Powered Insights</h1>
          <p className="text-gray-600 mt-1">Data-driven analytics and intelligent recommendations</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {INSIGHTS_DATA.map((insight) => {
          const Icon = insight.icon;
          return (
            <div key={insight.title} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className={`${insight.color} p-3 rounded-lg`}>
                  <Icon className="w-6 h-6 text-white" />
                </div>
                <h3 className="font-semibold text-[#202020] text-sm">{insight.title}</h3>
              </div>
              <div className="space-y-3">
                {insight.data.map((item, idx) => (
                  <div key={idx}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-gray-600">{item.label}</span>
                      <span className="text-xs font-medium text-green-600">{item.trend}</span>
                    </div>
                    <p className="text-2xl font-bold text-[#202020]">{item.value}</p>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-3 mb-6">
          <Target className="w-6 h-6 text-[#137ec2]" />
          <h2 className="text-xl font-bold text-[#202020]">Recommendations</h2>
        </div>
        <div className="space-y-4">
          {RECOMMENDATIONS_DATA.map((rec, idx) => (
            <div key={idx} className={`p-4 rounded-lg ${getPriorityColor(rec.priority)}`}>
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-[#202020]">{rec.title}</h3>
                <span className={`px-2 py-1 rounded text-xs font-medium ${
                  rec.priority === 'high'
                    ? 'bg-red-200 text-red-800'
                    : rec.priority === 'medium'
                    ? 'bg-yellow-200 text-yellow-800'
                    : 'bg-blue-200 text-blue-800'
                }`}>
                  {rec.priority.toUpperCase()}
                </span>
              </div>
              <p className="text-sm text-gray-700">{rec.description}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-[#202020] mb-4">Engagement Heatmap</h3>
          <div className="space-y-3">
            {HEATMAP_DATA.map((item) => (
              <div key={item.day} className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-600 w-24">{item.day}</span>
                <div className="flex-1 h-8 bg-gray-100 rounded overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#137ec2] to-[#fdc800] rounded"
                    style={{ width: item.width }}
                  ></div>
                </div>
                <span className="text-sm font-medium text-[#202020]">{item.value}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <h3 className="text-lg font-bold text-[#202020] mb-4">Subject Performance Distribution</h3>
          <div className="space-y-3">
            {SUBJECT_DATA.map((subject) => (
              <div key={subject.name} className="flex items-center gap-3">
                <span className="text-sm font-medium text-gray-600 w-32 truncate">{subject.name}</span>
                <div className="flex-1 h-6 bg-gray-100 rounded overflow-hidden">
                  <div
                    className={`h-full rounded ${subject.color}`}
                    style={{ width: subject.width }}
                  ></div>
                </div>
                <span className="text-sm font-medium text-[#202020]">{subject.value}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-r from-[#002147] to-[#137ec2] rounded-xl p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold mb-2">AI Model Status: Active & Learning</h2>
            <p className="text-blue-100">
              The  system is continuously analyzing patterns and improving recommendations based on real-time data.
              Last updated: {new Date().toLocaleString()}
            </p>
          </div>
          <Brain className="w-16 h-16 text-[#fdc800]" />
        </div>
      </div>
    </div>
  );
}