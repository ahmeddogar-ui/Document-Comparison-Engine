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

// Function to format numbers to K, M, etc.
const formatNumber = (value) => {
  if (value >= 1000000) {
    return (value / 1000000).toFixed(1) + 'M';
  }
  if (value >= 1000) {
    return (value / 1000).toFixed(1) + 'K';
  }
  return value.toString();
};

// ✅ Make it a function that returns the plugin object
const drawValuesOnTopPlugin = (dataLabelColor) => ({
    id: 'drawValuesOnTopPlugin',
    afterDatasetsDraw(chart) {
        const { ctx } = chart;
        chart.data.datasets.forEach((dataset, datasetIndex) => {
            const meta = chart.getDatasetMeta(datasetIndex);
            meta.data.forEach((bar, index) => {
                const value = dataset.data[index];
                if (value !== null && value !== undefined) {
                    ctx.save();
                    ctx.font = 'bold 14px Arial';
                    ctx.fillStyle = dataLabelColor || '#1E3B5E';
                    ctx.textAlign = 'center';
                    ctx.fillText(formatNumber(value), bar.x, bar.y - 6);
                    ctx.restore();
                }
            });
        });
    },
});

const CustomizedBarChart = ({ data, title, options }) => {
    const processedData = {
        ...data,
        datasets: data?.datasets?.map((dataset) => ({
            ...dataset,
            borderRadius: 8,
        })) || [],
    };

    const defaultOptions = {
        maintainAspectRatio: false,
        responsive: true,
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
            },
            datalabels: {
                display: true,
                anchor: 'center',
                align: 'center',
                color: (context) => {
                    const index = context.dataIndex;
                    const userLabel = context.chart.data.labels?.[index];
                    return data?.labelColorMap?.[userLabel] || 'white';
                },
                font: {
                    weight: 'bold',
                    size: 10,
                },
                formatter: (value, context) => {
                    const label = context.dataset.label || '';
                    return label.charAt(0).toUpperCase() + label.slice(1).toUpperCase();
                },
            },
        },
        scales: {
            x: {
                grid: {
                    display: false,
                    drawBorder: false,
                },
                ticks: {
                    font: { size: 12, weight: '600' },
                    color: data?.xTickLabelsColor || '#666',
                },
            },
            y: {
                display: false,
                grid: {
                    display: false,
                    drawBorder: false,
                },
                ticks: {
                    font: { size: 12 },
                    color: '#666',
                    callback: (value) => formatNumber(value),
                },
            },
        },
    };

    const combinedOptions = {
        ...defaultOptions,
        ...options,
        plugins: {
            ...defaultOptions.plugins,
            ...options?.plugins,
        },
    };

    return (
        <Bar
            data={processedData}
            options={combinedOptions}
            plugins={[ChartDataLabels, drawValuesOnTopPlugin(data?.dataLabelColor)]}
        />
    );
};

export default CustomizedBarChart;
