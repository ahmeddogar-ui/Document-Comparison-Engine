import React from 'react';
import { Bar } from 'react-chartjs-2';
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

// ✅ Safe number formatter (handles null, undefined, NaN)
const formatNumber = (value) => {
  if (value === null || value === undefined || isNaN(value)) {
    return ''; // or return '0' if you prefer to show zero instead of blank
  }

  const num = Number(value);

  if (num >= 1000000) {
    return (num / 1000000).toFixed(1) + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1) + 'K';
  }
  return num.toString();
};

// ✅ Custom plugin to add gap below legend
const addLegendGapPlugin = {
  id: 'addLegendGap',
  beforeInit(chart) {
    const originalFit = chart.legend.fit;
    chart.legend.fit = function fit() {
      originalFit.bind(chart.legend)();
      this.height += 50;
    };
  },
};

// ✅ Register all required chart elements and plugins
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels,
  addLegendGapPlugin
);

const BarChart = ({ data, title, options, rotateDataLabel = false }) => {
  const processedData = {
    ...data,
    datasets:
      data?.datasets?.map((dataset) => ({
        ...dataset,
        borderRadius: 2,
        maxBarThickness: 150,
        datalabels: {
          ...dataset.datalabels,
          formatter: (value) => formatNumber(value),
        },
      })) || [],
  };

  const defaultOptions = {
    layout: {
      padding: {
        top: 40,   // adjust as needed
      }
    },
    plugins: {
      title: {
        display: false,
        text: title,
        align: 'center',
        font: {
          family: 'Arial, sans-serif',
          weight: '600',
          size: 12,
        },
        color: '#666666',
      },
      legend: {
        display: false,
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
      addLegendGap: {},
      datalabels: {
        display: true,
        color: data?.dataLabelColor || '#5c636a',
        anchor: 'end',
        align: 'end',
        font: {
          weight: 'bold',
          size: 11,
          lineHeight: 4,
        },
        rotation: rotateDataLabel ? -90 : 0,
        formatter: (value) => formatNumber(value),
      },
    },
    scales: {
      y: {
        display: true,
        beginAtZero: true,
        ticks: {
          color: data?.dataLabelColor,
          font: {
            weight: 'bold',
            size: 12,
            family: 'Arial',
          },
          padding: 5,
          callback: (value) => formatNumber(value),
        },
      },
      x: {
        grid: {
          display: true,
          drawBorder: false,
        },
        ticks: {
          color: data?.dataLabelColor,
          font: {
            weight: 'bold',
            size: 12,
            family: 'Arial',
          },
          padding: 5,
        },
      },
    },
  };

  const combinedOptions = {
    ...defaultOptions,
    maintainAspectRatio: false,
    responsive: true,
    ...options,
    plugins: {
      ...defaultOptions.plugins,
      ...options?.plugins,
      legend: {
        ...defaultOptions.plugins.legend,
        ...options?.plugins?.legend,
      },
      datalabels: {
        ...defaultOptions.plugins.datalabels,
        ...options?.plugins?.datalabels,
        formatter: (value) => formatNumber(value),
      },
    },
    scales: {
      ...defaultOptions.scales,
      ...options?.scales,
      y: {
        ...defaultOptions.scales.y,
        ...options?.scales?.y,
        ticks: {
          ...defaultOptions.scales.y.ticks,
          ...options?.scales?.y?.ticks,
          callback: (value) => formatNumber(value),
        },
      },
      x: {
        ...defaultOptions.scales.x,
        ...options?.scales?.x,
      },
    },
  };

  return data?.datasets?.length > 0 ? <Bar data={processedData} options={combinedOptions} /> : <p>No data available</p>;
};

export default React.memo(BarChart);
