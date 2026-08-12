import React from "react";
import {
  Chart as ChartJS,
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  Title,
} from "chart.js";
import { Radar } from "react-chartjs-2";
import ChartDataLabels from "chartjs-plugin-datalabels";

// Register necessary Chart.js components
ChartJS.register(
  RadialLinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  Title,
  ChartDataLabels
);

const RadarChart = ({ data, title }) => {
  const defaultData = {
    labels: ["NorthShield", "TrueCover", "MapleSure", "UrbanGuard"],
    datasets: [
      {
        label: "Approval Rate (%)",
        data: [82, 76, 91, 69],
        backgroundColor: "rgba(30, 59, 94, 0.4)",
        borderColor: "#1E3B5E",
        borderWidth: 2,
        pointBackgroundColor: "#1E3B5E",
      },
    ],
  };

  const chartData = data || defaultData;

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: false,
        text: title || "Approval Rate by Insurance Provider",
        font: {
          size: 14,
          weight: "bold",
        },
        color: "#1E3B5E",
        padding: { top: 10, bottom: 10 },
      },
      legend: {
        display: false,
      },
      datalabels: {
        display: false, // you can enable this if you want value labels
      },
    },
    scales: {
      r: {
        angleLines: {
          color: "#cccccc",
        },
        grid: {
          color: "#e0e0e0",
        },
        suggestedMin: 0,
        suggestedMax: 100,
        ticks: {
          display: false, // hide circular value labels
        },
        pointLabels: {
          color: "#555555",
          font: {
            size: 12,
            weight: "bold",
          },
        },
      },
    },
  };

  if (!data || !data.labels?.length) {
    return <p>No data available</p>;
  }

  return (
    <div style={{ width: "100%", height: "400px" }}>
      <Radar data={chartData} options={options} />
    </div>
  );
};

export default React.memo(RadarChart);
