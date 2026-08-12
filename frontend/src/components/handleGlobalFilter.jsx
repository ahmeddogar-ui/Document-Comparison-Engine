import axios from 'axios';
import { abortController } from '../utils/abortController';

const handleGlobalFilter = async ({
  rowData,
  pathname,
  globalFilterValue,
  setIsLoading,
  setShowAlert,
  setAlertMessage,
  setAlertType,
  tableRef,
  triggerSessionExpire,
  logOut,
}) => {
  setIsLoading(true);
  setShowAlert(false);
  setAlertMessage('');
  setAlertType('');

  try {
    const response = await axios({
      method: 'post',
      url: '/api/FilterTableData',
      data: {
        pathname,
        table_data: rowData,
        filter_value: globalFilterValue,
      },
      signal: abortController.signal,
    });

    setIsLoading(false);
    const { status, data } = response;

    if (status === 200) {
      tableRef?.current?.setFilteredData(data || []);
    } else {
      setAlertMessage(
        'An error occurred while processing your request. Please try again later or contact the site administrator.'
      );
      setAlertType('error');
      setShowAlert(true);
    }
  } catch (error) {
    console.log('Filter Table Data Api: ', error);
    setIsLoading(false);

    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return;
    }

    const status = error?.response?.status;

    if (status === 403) {
      triggerSessionExpire();
    } else {
      setAlertMessage(
        status === 401
          ? 'Unauthorized access. You do not have the required permissions to perform this action.'
          : status === 429
          ? 'Request limit exceeded. Your account is temporarily disabled. Please contact the site administrator.'
          : 'An error occurred while processing your request. Please try again later or contact the site administrator.'
      );
      setAlertType('error');
      setShowAlert(true);

      if ([429,401].includes(status)) {
        setTimeout(logOut, 3000);
      }
    }
  }
};

export default handleGlobalFilter;