import React from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ChartDataLabels);

const formatNumber = (value) => {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
  if (value >= 1000) return (value / 1000).toFixed(1) + 'K';
  return value.toString();
};

const HorizontalBarChart = ({data}) => {

  const options = {
    indexAxis: 'y',  // horizontal bars
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: true,
        text: "Rod Compliant Pictures by City",
        font: { size: 16, weight: 'bold' },
        color: '#666',
      },
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          font: { size: 12 },
        },
      },
      datalabels: {
        color: data?.dataLabelColor || '#000',
        anchor: 'end',
        align: 'end',
        font: { weight: 'bold', size: 12},
        formatter: (value) => formatNumber(value),
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: '#1E3B5E',
          font: { size: 12, weight: 'bold' },
        },
        grid: { display: false },
      },
      x: {
        ticks: {
          color: '#1E3B5E',
          font: { size: 12, weight: 'bold' },
          callback: (value) => formatNumber(value),
        },
        grid: { drawBorder: false },
      },
    },
  };

  return (
    <div style={{ height: '100%', width: '100%' }}>
      <Bar data={data} options={options} />
    </div>
  );
};

export default HorizontalBarChart;
