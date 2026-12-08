/**
 * 统计数字滚动
 *
 * 职责：把非负整数逐位滚动到目标值，位移交给 CSS。
 * 边界：不处理小数与千分位；减少动效时直接显示。
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

import './StatNumber.css';

/** 列的竖排数字 */
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/** 逐位滚动到目标值 */
export function StatNumber({ value }: { value: number }): ReactNode {
  const [rolled, setRolled] = useState(false);
  const chars = [...String(value)];
  const digitCount = chars.filter(char => char >= '0' && char <= '9').length;

  useEffect(() => {
    const frame = requestAnimationFrame(() => setRolled(true));
    return () => cancelAnimationFrame(frame);
  }, [value]);

  let seen = 0;

  return (
    <span className="statNumber">
      <span className="statNumberValue">{value}</span>
      <span className="statNumberRoll" aria-hidden="true">
        {chars.map((char, index) => {
          if (char < '0' || char > '9') {
            return (
              <span key={`${char}-${index}`} className="statNumberSep">
                {char}
              </span>
            );
          }

          const order = digitCount - 1 - seen;
          seen += 1;
          const shift = rolled ? -Number(char) : 0;
          const style = {
            '--statNumber-shift': `${shift}em`,
            '--statNumber-delay': `${order * 0.06}s`
          } as CSSProperties;

          return (
            <span key={`${char}-${index}`} className="statNumberCol">
              <span className="statNumberTrack" style={style}>
                {DIGITS.map(digit => (
                  <span key={digit} className="statNumberDigit">
                    {digit}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
