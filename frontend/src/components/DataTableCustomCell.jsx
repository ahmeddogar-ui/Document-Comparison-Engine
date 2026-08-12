import { memo, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Tooltip from '@mui/material/Tooltip';

function isOverflown(element) {
  return (
    element.scrollHeight > element.clientHeight ||
    element.scrollWidth > element.clientWidth
  );
}

const CustomCell = memo(function CustomCell(props) {
  const { value, isNumber } = props;
  const cellValueRef = useRef(null);
  const [isOverflow, setIsOverflow] = useState(false);

  useEffect(() => {
    if (cellValueRef.current) {
      setIsOverflow(isOverflown(cellValueRef.current));
    }
  }, [value]);


  return (
    <Tooltip
      title={isOverflow ? value : ""}
      disableInteractive
      arrow
      placement="top-start"
    >
      <Box
        ref={cellValueRef}
        sx={{
          width: "100%",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
          fontSize: "12px",
          fontWeight: 400,
          textAlign: isNumber ? "right" : "left"
        }}
      >
        {![null, undefined, "", "null"].includes(value)
          ? isNumber
            ? new Intl.NumberFormat().format(value || 0)
            : value
          : null}
      </Box>
    </Tooltip>
  );
});

export function RenderCustomCell(props) {
  return (
    <CustomCell
      value={
        props?.value !== null && props?.value !== undefined
          ? props?.value?.toString()
          : ""
      }
      width={props?.width}
      isNumber={props?.isNumber || false}
    />
  );
}