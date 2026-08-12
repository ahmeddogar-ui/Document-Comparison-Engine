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

const DrilldownBarChartByChannel = ({ data, title }) => {
  const [currentLevel, setCurrentLevel] = useState('region');
  const [selectedChannel, setSelectedChannel] = useState(null);
  const [selectedRegion, setSelectedRegion] = useState(null);

  // Determine data to display based on the current level
  const getChartData = () => {
    if (currentLevel === 'region') {
      return {
        labels: data.channels.labels,
        datasets: [
          {
            label: 'Compliance %',
            data: data.channels.data,
            backgroundColor: '#4B6E99',
            borderRadius: 4,
          },
        ],
      };
    } else if (currentLevel === 'area' && selectedChannel) {
      const regionData = data.areas[selectedChannel] || { labels: [], data: [] };
      return {
        labels: regionData.labels,
        datasets: [
          {
            label: `Compliance % in ${selectedChannel}`,
            data: regionData.data,
            backgroundColor: '#587EAB',
            borderRadius: 4,
          },
        ],
      };
    } else if (currentLevel === 'territory' && selectedChannel && selectedRegion) {
      const territoryData = data.territories[selectedChannel]?.[selectedRegion] || { labels: [], data: [] };
      return {
        labels: territoryData.labels,
        datasets: [
          {
            label: `Compliance % in ${selectedRegion}`,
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
        text: currentLevel === 'region' 
          ? title 
          : `Compliance % in ${currentLevel === 'area' ? selectedChannel : selectedRegion}`,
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
          const channel = data.channels.labels[index];
          if (data.areas[channel]) {
            setSelectedChannel(channel);
            setCurrentLevel('area');
          }
        } else if (currentLevel === 'area' && selectedChannel) {
          const region = data.areas[selectedChannel].labels[index];
          if (data.territories[selectedChannel]?.[region]) {
            setSelectedRegion(region);
            setCurrentLevel('territory');
          }
        }
      }
    },
  };

  const handleBack = () => {
    if (currentLevel === 'territory') {
      setCurrentLevel('area');
      setSelectedRegion(null);
    } else if (currentLevel === 'area') {
      setCurrentLevel('region');
      setSelectedChannel(null);
    }
  };

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      {currentLevel !== 'region' && (
        <Button
          variant="outlined"
          onClick={handleBack}
          style={{ 
            position: 'absolute', 
            top: 10, 
            left: 10, 
            zIndex: 10,
            backgroundColor: 'white',
            textTransform: 'none',
            fontSize: '0.75rem',
            padding: '4px 8px',
            minWidth: 'unset'
          }}
          startIcon={
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M15 18L9 12L15 6" stroke="#1E3B5E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          }
        >
          Back
        </Button>
      )}
      {data ? <Chart type="bar" data={getChartData()} options={options} /> : <p>No data available</p>}
    </div>
  );
};

export default DrilldownBarChartByChannel;