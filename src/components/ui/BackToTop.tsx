import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpIcon } from 'lucide-react';
import Button from '../v2/ui/Button';

export default function BackToTop() {
  const { t } = useTranslation('common');
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const update = () => setVisible(window.scrollY >= window.innerHeight);
    update();
    window.addEventListener('scroll', update);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  if (!visible) return null;
  const label = t('navbar.backToTop', 'Back to top');

  return (
    <Button
      type='button'
      aria-label={label}
      title={label}
      onClick={() => window.scrollTo(0, 0)}
      className='fixed bottom-6 left-6 z-40 w-11 rounded-full px-0 shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ed-navy'
    >
      <ArrowUpIcon size={20} aria-hidden='true' />
    </Button>
  );
}
