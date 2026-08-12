import React from "react";
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
} from "chart.js";
import { Chart } from "react-chartjs-2";
import ChartDataLabels from "chartjs-plugin-datalabels";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  Title,
  Tooltip,
  Legend,
  ChartDataLabels
);

const formatNumber = (value) => {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + "M";
  if (value >= 1000) return (value / 1000).toFixed(1) + "K";
  return value.toString();
};

const BarLineChart = ({ data, title }) => {
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: false,
        text: title,
        align: "center",
        font: { family: "Arial, sans-serif", weight: "600", size: 12 },
        color: "#666666",
      },
      legend: {
        display: true,
        position: "top",
        labels: {
          usePointStyle: true,
          pointStyle: "circle",
          padding: 20,
          font: { family: "Arial, sans-serif", size: 12 },
        },
      },
      datalabels: {
        display: false,
        color: data?.dataLabelColor || "#5C636A",
        anchor: "end",
        align: "end",
        font: { weight: "bold", size: 12 },
        formatter: (value) => formatNumber(value),
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: "#5C636A",
          font: { weight: "bold", size: 12, family: "Arial" },
          callback: (value) => formatNumber(value),
        },
      },
      x: {
        grid: { display: false },
        ticks: {
          color: "#5C636A",
          font: { weight: "bold", size: 12, family: "Arial" },
        },
      },
    },
  };

  return data?.datasets?.length > 0 ? <Chart type="bar" data={data} options={options} /> : <p>No data available</p>;

};

export default React.memo(BarLineChart);
