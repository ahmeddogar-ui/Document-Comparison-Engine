import React, { useMemo } from 'react';
import { Pie } from 'react-chartjs-2';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

const legendSpacingPlugin = {
  id: 'legendSpacingPlugin',
  afterLayout(chart) {
    // Shift chart to the right by reducing chartArea width
    chart.chartArea.left += 20;   // 👈 Increase this number to move chart further right
  }
};


ChartJS.register(ArcElement, Tooltip, Legend, ChartDataLabels, legendSpacingPlugin);

const PieChart = ({ data, title, height, width }) => {
  const options = useMemo(() => ({
    layout: {
      padding: 0,
    },
    plugins: {
      legend: {
        position: 'left',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
        },
      },
      datalabels: {
        color: '#fff',
        font: {
          weight: 'bold',
          size: 12,
        },
        formatter: (value, context) => {
          const dataset = context.chart.data.datasets[0];
          const total = dataset.data.reduce((a, b) => a + b, 0);
          const percentage = total ? ((value / total) * 100).toFixed(1) + '%' : '0%';
          return percentage;
        },
      },
      title: {
        display: false,
        text: title,
        align: 'center',
        font: {
          size: 14,
          weight: '600',
        },
        color: '#444',
      },
      tooltip: {
        callbacks: {
          label: (context) => {
            const dataset = context.dataset;
            const total = dataset.data.reduce((a, b) => a + b, 0);
            const value = context.raw;
            const percentage = total ? ((value / total) * 100).toFixed(1) : 0;
            return `${context.label}: ${value} (${percentage}%)`;
          },
        },
      },
    },
  }), [title]);

  if (!data || !data.labels?.length) {
    return <p>No data available</p>;
  }

  const processedData = {
    ...data,
    datasets: data.datasets.map(dataset => ({
      ...dataset,
      radius: '80%',  
      borderWidth: 1,
      borderColor: '#fff',
      backgroundColor:
        dataset.backgroundColor ||
        ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'],
    })),
  };

  return (
    data ?
       <Pie
        data={processedData}
        options={{
          ...options,
          responsive: true,
          maintainAspectRatio: false,
        }}
      /> : <p>No data available</p>
  );
};

export default React.memo(PieChart);
