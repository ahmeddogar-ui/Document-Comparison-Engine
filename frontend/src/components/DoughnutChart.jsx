import React from "react";
import { Doughnut } from "react-chartjs-2";
import {
  Chart as ChartJS,
  ArcElement,
  Tooltip,
  Legend,
} from "chart.js";

// ✅ Improved legend gap plugin (works for Doughnut too)
const addLegendGapPlugin = {
  id: "addLegendGap",
  beforeInit(chart) {
    const originalFit = chart.legend.fit;
    chart.legend.fit = function fit() {
      originalFit.call(this);
      this.height += 2; // adjust space (reduce from default)
    };
  },
  afterInit(chart) {
    // Force a re-layout to apply the legend height change
    chart.update();
  },
};

ChartJS.register(ArcElement, Tooltip, Legend, addLegendGapPlugin);

const DoughnutChart = ({ data, height, width }) => {

  // ✅ Chart options (tightened spacing)
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    layout: {
      padding: {
        top: -5, // subtle upward pull
      },
    },
    plugins: {
      legend: {
         position: 'left',
        labels: {
          usePointStyle: true,
          padding: 10, // reduced label spacing
        },
      },
      datalabels: {
        display: true,
        color:  '#ffffff',
      },
      tooltip: {
        enabled: true,
      },
      addLegendGap: {},
    },
    cutout: "50%",
  };

    const processedData = {
    ...data,
    datasets: data?.datasets?.map(dataset => ({
      ...dataset,
      radius: '70%', 
    })),
  };

  return processedData?.datasets?.length > 0 ? <Doughnut data={processedData} options={options} height={height || 100} width={width || 100} /> : <p>No data available</p>;
};

export default React.memo(DoughnutChart);
