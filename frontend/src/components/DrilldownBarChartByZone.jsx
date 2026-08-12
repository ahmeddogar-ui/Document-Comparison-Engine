import React, { useState } from 'react';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend } from 'chart.js';
import { Chart } from 'react-chartjs-2';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Button } from '@mui/material';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend, ChartDataLabels);

const formatNumber = (value) => {
  if (value >= 1000000) return (value / 1000000).toFixed(1) + 'M';
  if (value >= 1000) return (value / 1000).toFixed(1) + 'K';
  return value.toString();
};

const DrilldownBarChartByZone = ({ data, title }) => {
  const [currentLevel, setCurrentLevel] = useState('region');
  const [selectedRegion, setSelectedRegion] = useState(null);
  const [selectedArea, setSelectedArea] = useState(null);

  // Determine data to display based on the current level
  const getChartData = () => {
    if (currentLevel === 'region') {
      return {
        labels: data.regions.labels,
        datasets: [
          {
            label: 'Compliance %',
            data: data.regions.data,
            backgroundColor: '#4B6E99',
            borderRadius: 4,
          },
        ],
      };
    } else if (currentLevel === 'area' && selectedRegion) {
      const areaData = data.areas[selectedRegion] || { labels: [], data: [] };
      return {
        labels: areaData.labels,
        datasets: [
          {
            label: `Compliance % in ${selectedRegion}`,
            data: areaData.data,
            backgroundColor: '#587EAB',
            borderRadius: 4,
          },
        ],
      };
    } else if (currentLevel === 'territory' && selectedRegion && selectedArea) {
      const territoryData = data.territories[selectedRegion]?.[selectedArea] || { labels: [], data: [] };
      return {
        labels: territoryData.labels,
        datasets: [
          {
            label: `Compliance % in ${selectedArea}`,
            data: territoryData.data,
            backgroundColor: '#1E3B5E',
            borderRadius: 4,
          },
        ],
      };
    }
    return { labels: [], datasets: [] };
  };

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      title: {
        display: true,
        text: currentLevel === 'region' ? title : `Compliance % by ${currentLevel.charAt(0).toUpperCase() + currentLevel.slice(1)}`,
        align: 'center',
        font: { family: 'Arial, sans-serif', weight: '600', size: 12 },
        color: '#666666',
      },
      legend: {
        display: true,
        position: 'top',
        labels: {
          usePointStyle: true,
          pointStyle: 'circle',
          padding: 20,
          font: { family: 'Arial, sans-serif', size: 12 },
        },
      },
      datalabels: {
        display: true,
        color: data?.dataLabelColor || '#1E3B5E',
        anchor: 'end',
        align: 'end',
        font: { weight: 'bold', size: 12 },
        formatter: (value) => formatNumber(value),
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          color: data?.dataLabelColor || '#1E3B5E',
          font: { weight: 'bold', size: 12, family: 'Arial' },
          callback: (value) => formatNumber(value),
        },
      },
      x: {
        grid: { display: false },
        ticks: {
          color: data?.dataLabelColor || '#1E3B5E',
          font: { weight: 'bold', size: 12, family: 'Arial' },
        },
      },
    },
    onClick: (event, elements) => {
      if (elements.length > 0) {
        const index = elements[0].index;
        if (currentLevel === 'region') {
          const region = data.regions.labels[index];
          if (data.areas[region]) {
            setSelectedRegion(region);
            setCurrentLevel('area');
          }
        } else if (currentLevel === 'area' && selectedRegion) {
          const area = data.areas[selectedRegion].labels[index];
          if (data.territories[selectedRegion]?.[area]) {
            setSelectedArea(area);
            setCurrentLevel('territory');
          }
        }
      }
    },
  };

  const handleBack = () => {
    if (currentLevel === 'territory') {
      setCurrentLevel('area');
      setSelectedArea(null);
    } else if (currentLevel === 'area') {
      setCurrentLevel('region');
      setSelectedRegion(null);
    }
  };

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      {currentLevel !== 'region' && (
        <Button
          variant="outlined"
          onClick={handleBack}
          style={{ position: 'absolute', top: 10, left: 10, zIndex: 10 }}
        >
          Back
        </Button>
      )}
      {data ? <Chart type="bar" data={getChartData()} options={options} /> : <p>No data available</p>}
    </div>
  );
};

export default DrilldownBarChartByZone;