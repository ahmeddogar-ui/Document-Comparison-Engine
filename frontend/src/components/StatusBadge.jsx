import { Box, styled } from "@mui/material";

const StatusBadge = styled(Box)(({ status }) => {
  let color = 'inherit';
  let backgroundColor = 'transparent';

  switch (status) {
    case 'Not Assigned':
      color = '#ffffff';  // Orange for pending
      backgroundColor = '#F4B42A';
      break;
    case 'Not Submitted':
      color = '#ffffff';  // Orange for pending
      backgroundColor = '#F4B42A';
      break;
    case 'Assigned':
      color = '#ffffff';  // Blue for assigned/initial active
      backgroundColor = '#9E7DF7';
      break
    case 'Scheduled':
      color = '#ffffff';  // Blue for assigned/initial active
      backgroundColor = '#9E7DF7';
      break
    case 'Submitted':
      color = '#ffffff';  // Blue for assigned/initial active
      backgroundColor = '#9E7DF7';
      break
    case 'Reassigned':
      color = '#ffffff';  // Blue for assigned/initial active
      backgroundColor = '#6db7e7';
      break
    case "Need Assistance":
      color = '#ffffff';  // Blue for assigned/initial active
      backgroundColor = '#6db7e7';
      break
    case 'Approved':
      color = '#ffffff';  // Purple for started/working on it
      backgroundColor = '#e9be36';
      break;
    case 'Rejected':
      color = '#ffffff';  // Red for failure/rejected
      backgroundColor = '#D2484F';
      break;
    case 'Cancelled':
      color = '#666666';  // Gray for cancelled/inactive
      backgroundColor = '#DADCDD';
      break;
    case 'Failed':
      color = '#ffffff';  // Gray for cancelled/inactive
      backgroundColor = '#D2484F';
      break;
    case 'Closed':
      color = '#ffffff';  // Green for done/finalized
      backgroundColor = '#B5B6B7';
      break;
    case 'Accepted':
      color = '#ffffff';  // Green for done/finalized
      backgroundColor = '#5AC47D';
      break;
    case 'Completed':
      color = '#ffffff';  // Green for done/finalized
      backgroundColor = '#5AC47D';
      break;
    case "Sold":
      color = "#ffffff";
      backgroundColor = "#2E8B57"; // Medium Green for sold
      break;
    case "Unsold":
      color = "#ffffff";
      backgroundColor = "#B0B0B0"; // Gray for unsold
      break;
    case "Rented":
      color = "#ffffff";
      backgroundColor = "#1E90FF"; // Blue for rented
      break;
    case "Further Action Required":
      color = "#ffffff";
      backgroundColor = "#1E90FF"; // Blue for rented
      break;
    case "Owner Occupied":
      color = "#ffffff";
      backgroundColor = "#1E90FF"; // Blue for rented
      break;
    default:
      break;

  }

  return {
    minWidth: '80px',
    display: 'flex',
    justifyContent: 'center',
    borderRadius: '10px',
    fontSize: '11px',
    color,
    fontStyle: "italic",
    backgroundColor,
    padding: "0 5px"
  };


});

export default StatusBadge;