import React from "react";
import {
  Chart as ChartJS,
  LinearScale,
  CategoryScale,
  PointElement,
  Tooltip,
  Legend,
  Title,
} from "chart.js";
import { Scatter } from "react-chartjs-2";
import ChartDataLabels from "chartjs-plugin-datalabels";

ChartJS.register(
  LinearScale,
  CategoryScale,
  PointElement,
  Tooltip,
  Legend,
  Title,
  ChartDataLabels
);

const ScatterChart = ({ data, title, height, width }) => {


  // Extract x labels dynamically
  const xLabels =
    data?.datasets?.[0]?.data?.map((item) => item.x) || [
      "Low",
      "Medium",
      "High",
      "Critical",
    ];

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: false,
        text: title || data.datasets?.[0]?.label || "Scatter Chart",
        font: { size: 14, weight: "bold" },
        color: "#1E3B5E",
        padding: { top: 10, bottom: 10 },
      },
      legend: {
        display: true,
        position: "top",
        labels: {
          usePointStyle: true,
          color: "#444",
          font: { size: 12 },
        },
      },
      tooltip: {
        callbacks: {
          label: (context) =>
            `${context.dataset.label}: $${context.raw.y} (${context.raw.x})`,
        },
      },
      datalabels: {
        display: false,
      },
    },
    scales: {
      x: {
        type: "category",
        labels: xLabels,
        grid: { color: "#e0e0e0" },
        title: {
          display: true,
          text: "Priority",
          color: "#555",
          font: { size: 13, weight: "bold" },
        },
        ticks: {
          font: { size: 12, weight: "bold" },
          color: "#555",
        },
      },
      y: {
        beginAtZero: true,
        grid: { color: "#e0e0e0" },
        title: {
          display: true,
          text: "Estimate ($)",
          color: "#555",
          font: { size: 13, weight: "bold" },
        },
        ticks: {
          font: { size: 12 },
          color: "#555",
          callback: (val) => `$${val}`,
        },
      },
    },
  };

  return data?.datasets?.length > 0 ? <Scatter data={data} options={options} height={height ? height : 100} width={width ? width : 100} /> : <p>No data available</p>;

};

export default React.memo(ScatterChart);
