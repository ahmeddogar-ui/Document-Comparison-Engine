import React, { useRef, useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartDataLabels
);

const LineChart = ({ data, title, width, height }) => {
  const chartRef = useRef(null);

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      datalabels: {
        display: true,
        color: '#1E3B5E',
        align: 'end',    // Align above the point
        anchor: 'end',   // Anchor at the end of the point
        offset: 6,
      },
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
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
        color: '#666',
      },
    },
    elements: {
      line: {
        tension: 0.4,
        fill: true, // Enable area fill
      },
    },
  }), [title]);

  // Clone and enhance data with gradient
  const dataWithGradient = useMemo(() => {
    if (!data || !chartRef.current) return data;

    const chart = chartRef.current;
    const ctx = chart.ctx;

    const updatedDatasets = data.datasets.map(ds => {
      const baseColor = ds.borderColor || ds.backgroundColor || 'rgba(99, 102, 241, 1)';
      const gradient = ctx.createLinearGradient(0, 0, 0, chart.height);
      gradient.addColorStop(0, `${baseColor}66`); // ~40% opacity
      gradient.addColorStop(1, `${baseColor}00`); // 0% opacity

      return {
        ...ds,
        backgroundColor: gradient,
        borderColor: baseColor,
        pointBackgroundColor: baseColor,
        fill: true,
      };
    });

    return {
      ...data,
      datasets: updatedDatasets,
    };
  }, [data]);

  return data?.datasets?.length > 0 ? <Line ref={chartRef} data={dataWithGradient} options={options} /> : <p>No data available</p>;
};

export default React.memo(LineChart);
