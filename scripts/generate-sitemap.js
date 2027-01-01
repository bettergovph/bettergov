#!/usr/bin/env node

/**
 * Script to generate sitemap.xml file for search engines and crawlers
 * This follows the same static site generation pattern as generate-llms-txt.js
 */

import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.join(__dirname, '..');
const siteOrigin = 'https://bettergov.ph';
const guidesPath = path.join(__dirname, '../src/data/guides/manifest.json');
const guides = JSON.parse(fs.readFileSync(guidesPath, 'utf8'));

// Import data from the project
const serviceCategoriesPath = path.join(
  __dirname,
  '../src/data/service_categories.json'
);
const departmentsPath = path.join(
  __dirname,
  '../src/data/directory/departments.json'
);
const constitutionalPath = path.join(
  __dirname,
  '../src/data/directory/constitutional.json'
);
const legislativePath = path.join(
  __dirname,
  '../src/data/directory/legislative.json'
);
const diplomaticPath = path.join(
  __dirname,
  '../src/data/directory/diplomatic.json'
);
const executivePath = path.join(
  __dirname,
  '../src/data/directory/executive.json'
);
const judicialPath = path.join(
  __dirname,
  '../src/data/directory/judicial.json'
);
const lguDirectoryPath = path.join(__dirname, '../src/data/directory/lgu');
const visaTypesPath = path.join(
  __dirname,
  '../src/data/visa/philippines_visa_types.json'
);
const floodControlPath = path.join(
  __dirname,
  '../src/data/flood_control/flood_control.json'
);
const contractorsPath = path.join(
  __dirname,
  '../src/data/flood_control/lookups/Contractor_with_counts.json'
);

// Static navigation data (same as in generate-llms-txt.js to maintain consistency)
const mainNavigation = [
  {
    label: 'Guides',
    href: '/guides',
    children: guides.map(guide => ({
      label: guide.title,
      href: `/guides/${guide.id}`,
    })),
  },
  {
    label: 'Philippines',
    href: '/philippines',
    children: [
      { label: 'About the Philippines', href: '/philippines/about' },
      { label: 'History', href: '/philippines/history' },
      { label: 'Regions', href: '/philippines/regions' },
      { label: 'Map', href: '/philippines/map' },
      { label: 'Hotlines', href: '/philippines/hotlines' },
      { label: 'Holidays', href: '/philippines/holidays' },
    ],
  },
  {
    label: 'Services',
    href: '/services',
    children: [], // Will be populated from service categories
  },
  {
    label: 'Travel',
    href: '/travel',
    children: [
      { label: 'Visa Information', href: '/travel/visa' },
      { label: 'Visa Types', href: '/travel/visa-types' },
      { label: 'Working in the Philippines', href: '/travel/visa-types/swp-c' },
    ],
  },
  {
    label: 'Government',
    href: '/government',
    children: [
      { label: 'Government at a Glance', href: '/government/overview' },
      { label: 'Executive', href: '/government/executive' },
      { label: 'Departments', href: '/government/departments' },
      { label: 'Constitutional', href: '/government/constitutional' },
      { label: 'Legislative', href: '/government/legislative' },
      { label: 'Judicial', href: '/government/judicial' },
      { label: 'Local Government', href: '/government/local' },
      { label: 'Diplomatic', href: '/government/diplomatic' },
      { label: 'Salary Grades', href: '/government/salary-grade' },
    ],
  },
  {
    label: 'Flood Control Projects',
    href: '/flood-control-projects',
    children: [
      { label: 'Charts', href: '/flood-control-projects' },
      { label: 'Table', href: '/flood-control-projects/table' },
      { label: 'Map', href: '/flood-control-projects/map' },
      { label: 'Contractors', href: '/flood-control-projects/contractors' },
    ],
  },
];

// Function to load data
function loadData() {
  try {
    // Import service categories
    const serviceCategoriesRaw = fs.readFileSync(serviceCategoriesPath, 'utf8');
    const serviceCategories = JSON.parse(serviceCategoriesRaw);

    // Import government directory data
    const departments = JSON.parse(fs.readFileSync(departmentsPath, 'utf8'));
    const constitutional = JSON.parse(
      fs.readFileSync(constitutionalPath, 'utf8')
    );
    const legislative = JSON.parse(fs.readFileSync(legislativePath, 'utf8'));
    const diplomatic = JSON.parse(fs.readFileSync(diplomaticPath, 'utf8'));
    const executive = JSON.parse(fs.readFileSync(executivePath, 'utf8'));
    const judicial = JSON.parse(fs.readFileSync(judicialPath, 'utf8'));
    const visaTypes = JSON.parse(fs.readFileSync(visaTypesPath, 'utf8'));

    // The LGU router resolves a region by its data filename first (pathToSlug
    // in src/lib/lgu.ts), so the filename is the canonical slug.
    const lguRegions = fs
      .readdirSync(lguDirectoryPath)
      .filter(file => file.endsWith('.json'))
      .sort()
      .map(file => ({
        ...JSON.parse(
          fs.readFileSync(path.join(lguDirectoryPath, file), 'utf8')
        ),
        slug: file.replace(/\.json$/, ''),
      }));

    // Populate services children from categories
    const servicesNav = mainNavigation.find(nav => nav.label === 'Services');
    if (servicesNav) {
      servicesNav.children = serviceCategories.categories
        .filter(category => category.slug !== 'uncategorized')
        .map(category => ({
          label: category.category,
          href: `/services?category=${category.slug}`,
        }));
    }

    return {
      mainNavigation,
      serviceCategories,
      departments,
      constitutional,
      legislative,
      diplomatic,
      executive,
      judicial,
      lguRegions,
      visaTypes,
    };
  } catch (error) {
    console.error('Error loading data:', error);
    process.exit(1);
  }
}

// Function to generate government-specific URLs
function generateGovernmentUrls(siteUrl, governmentData) {
  const urls = new Set();

  // Executive branch specific pages
  const executivePages = [
    {
      url: `${siteUrl}/government/executive/president`,
      priority: '0.8',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/executive/vice-president`,
      priority: '0.8',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/executive/office-of-the-president`,
      priority: '0.8',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/executive/office-of-the-vice-president`,
      priority: '0.7',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/executive/presidential-communications-office`,
      priority: '0.6',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/executive/other-executive-offices`,
      priority: '0.6',
      changefreq: 'monthly',
    },
  ];

  executivePages.forEach(page => urls.add(page));

  // Department pages (individual departments)
  if (governmentData.departments && Array.isArray(governmentData.departments)) {
    governmentData.departments.forEach(dept => {
      if (dept.slug) {
        urls.add({
          url: `${siteUrl}/government/departments/${encodeURIComponent(dept.slug)}`,
          priority: '0.6',
          changefreq: 'monthly',
        });
      }
    });
  }

  // Constitutional offices (individual offices)
  if (
    governmentData.constitutional &&
    Array.isArray(governmentData.constitutional)
  ) {
    // Every office has a detail page, including GOCCs and SUCs.
    governmentData.constitutional.forEach(office => {
      if (office.slug) {
        urls.add({
          url: `${siteUrl}/government/constitutional/${encodeURIComponent(office.slug)}`,
          priority: '0.6',
          changefreq: 'monthly',
        });
      }
    });

    // Add GOCCs and SUCs special pages
    urls.add({
      url: `${siteUrl}/government/constitutional/goccs`,
      priority: '0.6',
      changefreq: 'monthly',
    });

    urls.add({
      url: `${siteUrl}/government/constitutional/sucs`,
      priority: '0.6',
      changefreq: 'monthly',
    });
  }

  // Legislative branch specific pages
  const legislativePages = [
    {
      url: `${siteUrl}/government/legislative/house-members`,
      priority: '0.7',
      changefreq: 'weekly',
    },
    {
      url: `${siteUrl}/government/legislative/party-list-members`,
      priority: '0.7',
      changefreq: 'weekly',
    },
    {
      url: `${siteUrl}/government/legislative/senate-committees`,
      priority: '0.6',
      changefreq: 'monthly',
    },
  ];

  legislativePages.forEach(page => urls.add(page));

  // Legislative chambers (individual chambers)
  if (governmentData.legislative && Array.isArray(governmentData.legislative)) {
    governmentData.legislative.forEach(chamber => {
      if (chamber.slug) {
        urls.add({
          url: `${siteUrl}/government/legislative/${encodeURIComponent(chamber.slug)}`,
          priority: '0.7',
          changefreq: 'monthly',
        });
      }
    });
  }

  // Courts of the judicial branch
  if (governmentData.judicial && Array.isArray(governmentData.judicial)) {
    governmentData.judicial.forEach(court => {
      if (court.slug) {
        urls.add({
          url: `${siteUrl}/government/judicial/${encodeURIComponent(court.slug)}`,
          priority: '0.7',
          changefreq: 'monthly',
        });
      }
    });
  }

  // Diplomatic missions specific pages
  const diplomaticPages = [
    {
      url: `${siteUrl}/government/diplomatic/missions`,
      priority: '0.6',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/diplomatic/consulates`,
      priority: '0.6',
      changefreq: 'monthly',
    },
    {
      url: `${siteUrl}/government/diplomatic/organizations`,
      priority: '0.6',
      changefreq: 'monthly',
    },
  ];

  diplomaticPages.forEach(page => urls.add(page));

  // Every visa type has a detail page at /travel/visa-types/<id>.
  if (
    governmentData.visaTypes &&
    Array.isArray(governmentData.visaTypes.categories)
  ) {
    governmentData.visaTypes.categories.forEach(category => {
      (category.visaTypes || []).forEach(visa => {
        if (visa.id) {
          urls.add({
            url: `${siteUrl}/travel/visa-types/${encodeURIComponent(visa.id)}`,
            priority: '0.6',
            changefreq: 'monthly',
          });
        }
      });
    });
  }

  // Regional LGU pages, one per file in src/data/directory/lgu/
  if (governmentData.lguRegions && Array.isArray(governmentData.lguRegions)) {
    governmentData.lguRegions.forEach(region => {
      if (region.slug) {
        urls.add({
          url: `${siteUrl}/government/local/${encodeURIComponent(region.slug)}`,
          priority: '0.7',
          changefreq: 'monthly',
        });
      }
    });
  }

  return Array.from(urls);
}

// Function to generate all site URLs
function generateSiteUrls(mainNavigation, governmentData) {
  const siteUrl = 'https://bettergov.ph';
  const urls = new Set();

  // Add main pages with priorities and change frequencies
  const mainPages = [
    { url: `${siteUrl}/`, priority: '1.0', changefreq: 'daily' },
    { url: `${siteUrl}/services`, priority: '0.9', changefreq: 'weekly' },
  ];

  mainPages.forEach(page => urls.add(page));

  // Add data pages
  const dataPages = [
    { url: `${siteUrl}/data/weather`, priority: '0.7', changefreq: 'hourly' },
    { url: `${siteUrl}/data/forex`, priority: '0.7', changefreq: 'daily' },
    // Article pages are fetched live from the e.gov.ph API at runtime, so
    // only the listing (and its category views) can be enumerated here.
    { url: `${siteUrl}/news`, priority: '0.8', changefreq: 'daily' },
    {
      url: `${siteUrl}/news?category=circular`,
      priority: '0.6',
      changefreq: 'daily',
    },
    {
      url: `${siteUrl}/news?category=press-release`,
      priority: '0.6',
      changefreq: 'daily',
    },
  ];

  dataPages.forEach(page => urls.add(page));

  // Add flood control projects
  const floodPages = [
    {
      url: `${siteUrl}/flood-control-projects`,
      priority: '0.8',
      changefreq: 'weekly',
    },
    {
      url: `${siteUrl}/flood-control-projects/table`,
      priority: '0.7',
      changefreq: 'weekly',
    },
    {
      url: `${siteUrl}/flood-control-projects/map`,
      priority: '0.7',
      changefreq: 'weekly',
    },
    {
      url: `${siteUrl}/flood-control-projects/contractors`,
      priority: '0.6',
      changefreq: 'monthly',
    },
  ];

  floodPages.forEach(page => urls.add(page));

  // Add navigation-based pages
  mainNavigation.forEach(section => {
    if (section.href) {
      // Determine priority based on section
      let priority = '0.8';
      let changefreq = 'weekly';

      if (section.label === 'Philippines') {
        priority = '0.9';
        changefreq = 'monthly';
      } else if (section.label === 'Services') {
        priority = '0.9';
        changefreq = 'weekly';
      } else if (section.label === 'Government') {
        priority = '0.8';
        changefreq = 'monthly';
      }

      urls.add({
        url: `${siteUrl}${section.href}`,
        priority,
        changefreq,
      });
    }

    if (section.children) {
      section.children.forEach(child => {
        if (child.href) {
          // Child pages get slightly lower priority
          let priority = '0.7';
          let changefreq = 'monthly';

          if (section.label === 'Services') {
            priority = '0.8';
            changefreq = 'weekly';
          } else if (section.label === 'Philippines') {
            priority = '0.7';
            changefreq = 'monthly';
          }

          urls.add({
            url: `${siteUrl}${child.href}`,
            priority,
            changefreq,
          });
        }
      });
    }
  });

  // Add detailed government pages
  const governmentUrls = generateGovernmentUrls(siteUrl, governmentData);
  governmentUrls.forEach(urlObj => urls.add(urlObj));

  // Several navigation sources contribute the same URL; keep the first
  // definition so every <loc> appears once.
  const uniqueUrls = new Map();
  urls.forEach(urlObj => {
    if (!uniqueUrls.has(urlObj.url)) uniqueUrls.set(urlObj.url, urlObj);
  });

  return Array.from(uniqueUrls.values());
}

// Backing files for static routes. Dynamic detail routes are resolved below.
const staticSources = {
  '/': 'src/pages/Home.tsx',
  '/about': 'src/App.tsx',
  '/data/forex': 'src/pages/data/forex.tsx',
  '/data/weather': 'src/pages/data/weather.tsx',
  '/design': 'src/pages/design/guide.tsx',
  '/design/overview': 'src/pages/design/index.tsx',
  '/design/styles': 'src/pages/design/styles.tsx',
  '/design/components': 'src/pages/design/components.tsx',
  '/design/patterns': 'src/pages/design/patterns.tsx',
  '/design/accessibility': 'src/pages/design/accessibility.tsx',
  '/flood-control-projects': floodControlPath,
  '/flood-control-projects/table': floodControlPath,
  '/flood-control-projects/map': floodControlPath,
  '/flood-control-projects/contractors': contractorsPath,
  '/government': 'src/pages/government/index.tsx',
  '/government/constitutional': constitutionalPath,
  '/government/constitutional/goccs': constitutionalPath,
  '/government/constitutional/sucs': constitutionalPath,
  '/government/departments': departmentsPath,
  '/government/diplomatic': diplomaticPath,
  '/government/diplomatic/consulates': diplomaticPath,
  '/government/diplomatic/missions': diplomaticPath,
  '/government/diplomatic/organizations': diplomaticPath,
  '/government/executive': executivePath,
  '/government/executive/office-of-the-president':
    'src/pages/government/executive/office-of-the-president.tsx',
  '/government/executive/office-of-the-vice-president':
    'src/pages/government/executive/office-of-the-vice-president.tsx',
  '/government/executive/other-executive-offices':
    'src/pages/government/executive/other-executive-offices.tsx',
  '/government/executive/president':
    'src/pages/government/executive/president.tsx',
  '/government/executive/presidential-communications-office':
    'src/pages/government/executive/presidential-communications-office.tsx',
  '/government/executive/vice-president':
    'src/pages/government/executive/vice-president.tsx',
  '/government/judicial': judicialPath,
  '/government/legislative': legislativePath,
  '/government/legislative/house-members':
    'src/data/directory/house_members.json',
  '/government/legislative/party-list-members':
    'src/data/directory/party_list_representatives.json',
  '/government/legislative/senate-committees': legislativePath,
  '/government/local': 'src/pages/government/local/index.tsx',
  '/government/overview': 'src/pages/government/overview/index.tsx',
  '/government/salary-grade': 'src/pages/government/salary-grade/index.tsx',
  '/guides': guidesPath,
  '/news': 'src/pages/news/index.tsx',
  '/philippines': 'src/pages/philippines/about/index.tsx',
  '/philippines/about': 'src/pages/philippines/about/index.tsx',
  '/philippines/history': 'src/pages/philippines/history/index.tsx',
  '/philippines/holidays': 'src/data/holidays.ts',
  '/philippines/hotlines': 'src/data/philippines_hotlines.json',
  '/philippines/map': 'src/pages/philippines/map/index.tsx',
  '/philippines/regions': 'src/data/regions.json',
  '/search': 'src/pages/Search.tsx',
  '/services': serviceCategoriesPath,
  '/sitemap': 'src/pages/sitemap/index.tsx',
  '/travel': 'src/pages/travel/visa/index.tsx',
  '/travel/visa': 'src/data/visa/philippines_visa_policy.json',
  '/travel/visa-types': visaTypesPath,
};

const detailSources = [
  { prefix: '/government/departments/', file: departmentsPath },
  { prefix: '/government/constitutional/', file: constitutionalPath },
  { prefix: '/government/judicial/', file: judicialPath },
  { prefix: '/government/legislative/', file: legislativePath },
];

const dateFieldNames = [
  'lastmod',
  'last_modified',
  'lastUpdated',
  'updatedAt',
  'updated_at',
  'reviewedAt',
  'as_of',
  'checked',
];

const jsonCache = new Map();
const gitDateCache = new Map();

function readJsonCached(file) {
  if (!jsonCache.has(file)) {
    jsonCache.set(file, JSON.parse(fs.readFileSync(file, 'utf8')));
  }
  return jsonCache.get(file);
}

function normalizeDate(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

// Find the first update date carried by a data record, including nested
// source blocks such as departments' `officials_source.as_of`.
function findDateField(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 4) return null;
  if (Array.isArray(value)) {
    for (const item of value) {
      const date = findDateField(item, depth + 1);
      if (date) return date;
    }
    return null;
  }
  for (const key of dateFieldNames) {
    const date = normalizeDate(value[key]);
    if (date) return date;
  }
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') {
      const date = findDateField(child, depth + 1);
      if (date) return date;
    }
  }
  return null;
}

function resolveBackingSource(url) {
  const pathname = url.split('?')[0];
  const relativePath = pathname.replace(siteOrigin, '') || '/';

  const staticSource = staticSources[relativePath];
  if (staticSource) {
    return {
      file: path.isAbsolute(staticSource)
        ? staticSource
        : path.join(projectRoot, staticSource),
    };
  }

  if (relativePath.startsWith('/guides/')) {
    const id = decodeURIComponent(relativePath.slice('/guides/'.length));
    const guide = guides.find(item => item.id === id);
    return { file: guidesPath, date: guide && findDateField(guide) };
  }

  if (relativePath.startsWith('/government/local/')) {
    const slug = decodeURIComponent(
      relativePath.slice('/government/local/'.length)
    );
    const file = path.join(lguDirectoryPath, `${slug}.json`);
    if (fs.existsSync(file)) {
      return { file, date: findDateField(readJsonCached(file)) };
    }
    return null;
  }

  for (const source of detailSources) {
    if (relativePath.startsWith(source.prefix)) {
      const slug = decodeURIComponent(relativePath.slice(source.prefix.length));
      const data = readJsonCached(source.file);
      const entry = Array.isArray(data)
        ? data.find(item => item.slug === slug)
        : null;
      return { file: source.file, date: entry && findDateField(entry) };
    }
  }

  if (relativePath.startsWith('/travel/visa-types/')) {
    const id = decodeURIComponent(
      relativePath.slice('/travel/visa-types/'.length)
    );
    const data = readJsonCached(visaTypesPath);
    const entry = (data.categories || [])
      .flatMap(category => category.visaTypes || [])
      .find(visa => visa.id === id);
    return { file: visaTypesPath, date: entry && findDateField(entry) };
  }

  return null;
}

function getGitCommitDate(file) {
  if (gitDateCache.has(file)) return gitDateCache.get(file);

  let date = null;
  try {
    const output = execFileSync(
      'git',
      ['log', '-1', '--format=%cs', '--', path.relative(projectRoot, file)],
      {
        cwd: projectRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'ignore'],
        timeout: 5000,
      }
    ).trim();
    date = normalizeDate(output);
  } catch {
    // A missing git binary or a shallow clone without this file's history
    // must not break the build; fall through to the file mtime.
    date = null;
  }

  gitDateCache.set(file, date);
  return date;
}

function getLastmod(url) {
  const source = resolveBackingSource(url);
  if (!source) return null;
  if (source.date) return source.date;

  const gitDate = getGitCommitDate(source.file);
  if (gitDate) return gitDate;

  try {
    return fs.statSync(source.file).mtime.toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

// Function to generate XML sitemap content
function generateSitemapXml(urls) {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`;

  urls.forEach(urlObj => {
    const lastmod = getLastmod(urlObj.url);
    xml += `
  <url>
    <loc>${urlObj.url}</loc>`;
    if (lastmod) {
      xml += `
    <lastmod>${lastmod}</lastmod>`;
    }
    xml += `
    <changefreq>${urlObj.changefreq}</changefreq>
    <priority>${urlObj.priority}</priority>
  </url>`;
  });

  xml += `
</urlset>`;

  return xml;
}

// Main execution
function main() {
  console.log('🗺️  Generating sitemap.xml...');

  try {
    // Load data
    const {
      mainNavigation,
      departments,
      constitutional,
      legislative,
      diplomatic,
      executive,
      judicial,
      lguRegions,
      visaTypes,
    } = loadData();

    // Prepare government data object
    const governmentData = {
      departments,
      constitutional,
      legislative,
      diplomatic,
      executive,
      judicial,
      lguRegions,
      visaTypes,
    };

    // Generate URLs
    const urls = generateSiteUrls(mainNavigation, governmentData);

    // Generate XML content
    const content = generateSitemapXml(urls);

    // Define output path (public directory)
    const outputPath = path.join(__dirname, '../public/sitemap.xml');

    // Write file
    fs.writeFileSync(outputPath, content, 'utf8');

    console.log('✅ Successfully generated sitemap.xml');
    console.log(`📄 File saved to: ${outputPath}`);
    console.log(`🔗 URLs included: ${urls.length}`);
    console.log(`📏 Content length: ${content.length} characters`);
  } catch (error) {
    console.error('❌ Error generating sitemap.xml:', error);
    process.exit(1);
  }
}

// Run the script
main();
