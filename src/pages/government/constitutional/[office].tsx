import { FC } from 'react';
import { useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import constitutionalData from '../../../data/directory/constitutional.json';
import Container from '../../../components/v2/ui/Container';
import SectionHeader from '../../../components/v2/ui/SectionHeader';
import DetailHeader from '../../../components/v2/directory/DetailHeader';
import OfficialsTable, {
  type OfficialRow,
} from '../../../components/v2/directory/OfficialsTable';
import { titleCase } from '../../../lib/directory';

type Constitutional = {
  slug: string;
  name: string;
  office_type?: string;
  description?: string;
  address?: string;
  trunklines?: string[];
  website?: string;
  email?: string;
  officials?: OfficialRow[];
};

const MAX_DESCRIPTION_LENGTH = 155;

const firstSentence = (text: string): string => {
  const match = text.trim().match(/^([\s\S]+?[.!?])(?:\s|$)/);
  return match ? match[1] : text.trim();
};

const truncateDescription = (text: string): string => {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= MAX_DESCRIPTION_LENGTH) return normalized;
  const cut = normalized.slice(0, MAX_DESCRIPTION_LENGTH - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).replace(
    /[.,;:!?-]+$/,
    ''
  )}…`;
};

const ConstitutionalOfficePage: FC = () => {
  const { office: param } = useParams<{ office: string }>();
  const office = (constitutionalData as Constitutional[]).find(
    c => c.slug === decodeURIComponent(param || '')
  );

  if (!office) {
    return (
      <main className='min-h-screen bg-white font-sans-ed text-ed-ink antialiased'>
        <DetailHeader
          breadcrumbs={[
            { label: 'Directory', to: '/government' },
            { label: 'Constitutional', to: '/government/constitutional' },
            { label: 'Not found' },
          ]}
          title='Office not found.'
          lede='Please pick an office from the directory.'
        />
      </main>
    );
  }

  const displayName = titleCase(office.name);
  const description = truncateDescription(
    office.description?.trim()
      ? firstSentence(office.description)
      : `Contact details and officials for the ${displayName} in the BETTERGOV.PH government directory.`
  );

  return (
    <main className='min-h-screen bg-white font-sans-ed text-ed-ink antialiased'>
      <Helmet>
        <title>{`${displayName} | BETTERGOV.PH`}</title>
        <meta name='description' content={description} />
      </Helmet>
      <DetailHeader
        breadcrumbs={[
          { label: 'Directory', to: '/government' },
          { label: 'Constitutional', to: '/government/constitutional' },
          { label: displayName },
        ]}
        title={displayName}
        lede={office.description}
        address={office.address}
        trunkline={office.trunklines?.[0]}
        website={office.website}
        email={office.email}
      />

      <section className='py-12 max-md:py-6'>
        <Container>
          {office.officials && office.officials.length > 0 && (
            <>
              <SectionHeader
                label='Officials'
                meta={`${office.officials.length} people`}
              />
              <OfficialsTable officials={office.officials} />
            </>
          )}
        </Container>
      </section>
    </main>
  );
};

export default ConstitutionalOfficePage;
