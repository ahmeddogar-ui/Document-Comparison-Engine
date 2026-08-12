import React, { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Bar } from 'react-chartjs-2';

// Register plugins
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ChartDataLabels);

// Format numbers to K/M
const formatNumber = (value) => {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
  if (value >= 1000) return (value / 1000).toFixed(1) + 'K';
  return value.toString();
};

const StackBarChart = ({ dataForChar, colors, chartLabels, chartFor }) => {
  const [chartData, setChartData] = useState([]);

  useEffect(() => {
    if (dataForChar && colors?.length) {
      const transformedData = Object.entries(dataForChar).map(([label, data], i) => ({
        label,
        data,
        backgroundColor: `#${colors[i]}`,
        borderRadius: 4,
        datalabels: {
          formatter: formatNumber
        }
      }));
      setChartData(transformedData);
    }
  }, [dataForChar, colors]);

  const labels = chartLabels || [];
  const dataLabelColor = '#1E3B5E';

  const chartDataStructure = {
    labels,
    datasets: chartData
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: !!chartFor,
        text: chartFor || '',
        align: 'center',
        font: {
          family: 'Arial, sans-serif',
          weight: '600',
          size: 12,
        },
        color: '#666666',
      },
      legend: {
        display: true,
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 20,
          font: {
            family: 'Arial, sans-serif',
            size: 12,
          },
        },
      },
      datalabels: {
        display: true,
        color: dataLabelColor,
        font: {
          weight: 'bold',
          size: 14
        },
        formatter: formatNumber,
      },
    },
    scales: {
      x: {
        stacked: true,
        grid: {
          display: false,
          drawBorder: false,
        },
        ticks: {
          color: dataLabelColor,
          font: {
            weight: 'bold',
            size: 12,
            family: 'Arial',
          },
          padding: 5,
        },
      },
      y: {
        stacked: true,
        beginAtZero: true,
        ticks: {
          color: dataLabelColor,
          font: {
            weight: 'bold',
            size: 12,
            family: 'Arial',
          },
          padding: 5,
          callback: formatNumber,
        },
      },
    },
  };

  return (
    <div style={{ width: '100%' }}>
      <Bar data={chartDataStructure} options={options} />
    </div>
  );
};

export default StackBarChart;
