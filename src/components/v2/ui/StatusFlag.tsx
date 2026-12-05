import { FC, HTMLAttributes } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../lib/utils';
import { STATE_LABELS, type DisplayState } from '../../../lib/serviceStatus';

type Props = HTMLAttributes<HTMLSpanElement> & {
  state: DisplayState;
};

const stateClasses: Record<DisplayState, { flag: string; dot: string }> = {
  operational: {
    flag: 'bg-success-50 text-success-800 border-success-300',
    dot: 'bg-success-600',
  },
  maintenance: {
    flag: 'bg-warning-50 text-warning-800 border-warning-400',
    dot: 'bg-warning-500',
  },
  degraded: {
    flag: 'bg-ed-paper-2 text-ed-ink-2 border-ed-gold',
    dot: 'bg-ed-gold',
  },
  down: {
    flag: 'bg-ed-red text-white border-ed-red',
    dot: 'bg-white',
  },
  unsupported: {
    flag: 'bg-transparent text-ed-ink-2 border-ed-rule-strong',
    dot: 'bg-ed-ink-4',
  },
  pending: {
    flag: 'bg-transparent text-ed-ink-4 border-ed-rule',
    dot: 'bg-ed-rule-strong',
  },
};

/**
 * A Flag for a service's live status: a dot plus a word, so the state reads
 * without colour.
 */
const StatusFlag: FC<Props> = ({ state, className, ...rest }) => {
  const { t } = useTranslation('common');
  const classes = stateClasses[state];
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border px-2 py-[3px] font-mono-ed text-[10px] uppercase tracking-[0.14em] whitespace-nowrap',
        classes.flag,
        className
      )}
      {...rest}
    >
      <span
        aria-hidden='true'
        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', classes.dot)}
      />
      {t(`serviceStatus.state.${state}`, STATE_LABELS[state])}
    </span>
  );
};

export default StatusFlag;
