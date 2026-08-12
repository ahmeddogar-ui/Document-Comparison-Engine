import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { CircularProgress } from '@mui/material';

const StatCard = ({ title, data, isLoading = false, showCurrentMonthTrend = false, showPercentageWithValues = false }) => {
  const {
    currentMonthValue,
    currentMonthPercentage,
    lastMonthValue,
    lastMonthPercentage,
    isIncreasingTrendCurrent,
    isIncreasingTrendLast,
    
  } = data || {}; // Destructure with fallback to empty object

  const CurrentIndicatorIcon = isIncreasingTrendCurrent ? ArrowUpwardIcon : ArrowDownwardIcon;
  const currentIndicatorColor = isIncreasingTrendCurrent ? 'text-green-500' : 'text-red-500';
  const LastIndicatorIcon = isIncreasingTrendLast ? ArrowUpwardIcon : ArrowDownwardIcon;
  const lastIndicatorColor = !showCurrentMonthTrend ? (isIncreasingTrendLast ? 'text-green-500' : 'text-red-500') : 'text-[#1E3B5E]-500';

  return (
    <div className = "relative bg-[#F0F0F8] rounded-2xl shadow-sm w-[200px] h-[150px] p-4 flex flex-col justify-between">
      {/* Top title - always shown */}
      <p className = "text-[12px] font-medium text-[#1E3B5E]">{title}</p>

      {isLoading && !data ? (
        <div className = "flex-1 flex items-center justify-center">
          <CircularProgress size = {24} sx = {{ color: '#1E3B5E' }} />
        </div>
      ) : (
        <>
          {/* Current month value, percentage, and indicator - inline */}
          <div className = "text-2xl font-bold text-[#1E3B5E] flex items-center justify-between">
            {currentMonthValue?.toLocaleString() || 0}{showPercentageWithValues && '%'}
            {showCurrentMonthTrend &&
              currentMonthPercentage !== undefined && currentMonthPercentage !== null && (
                <span className = {`ml-2 flex items-center ${currentIndicatorColor}`}>
                  {`${currentMonthPercentage}%`}
                  <CurrentIndicatorIcon fontSize = "medium" />
                </span>
              )
            }
          </div>

          {/* Last month value, percentage, and indicator */}
          <div className = "flex justify-between items-center mt-2">
            <div className = "text-xs text-[#1E3B5E] flex items-center">
              LM {lastMonthValue?.toLocaleString() || 0}{showPercentageWithValues && '%'}
            </div>
            <div className = {`flex items-center ${lastIndicatorColor} text-[12px] font-semibold`}>
              {lastMonthPercentage !== undefined && lastMonthPercentage !== null && (
                <span className = "ml-1">{`${lastMonthPercentage}%`}</span>
              )}
              {lastMonthPercentage !== undefined && lastMonthPercentage !== null && !showCurrentMonthTrend && (
                <LastIndicatorIcon fontSize = "small" className = "mr-1" />
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default StatCard;