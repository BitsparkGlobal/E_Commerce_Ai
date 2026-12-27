import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../src/generated/prisma';

const connectionUrl = process.env.DATABASE_MIGRATION_URL ?? process.env.DATABASE_URL;
if (!connectionUrl) throw new Error('DATABASE_URL must be set');

const parsed = new URL(connectionUrl);
const adapter = new PrismaMariaDb({
  host: parsed.hostname,
  port: Number(parsed.port || 3306),
  user: decodeURIComponent(parsed.username),
  password: decodeURIComponent(parsed.password),
  database: parsed.pathname.replace(/^\//, ''),
  connectionLimit: 5,
  allowPublicKeyRetrieval: true,
});
const prisma = new PrismaClient({ adapter });

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function upsertCategoryWithClosure(
  orgId: string,
  name: string,
  code: string,
  parentId: string | null,
  slugPrefix = '',
  position = 0,
) {
  const slug = slugify(slugPrefix ? `${slugPrefix}-${name}` : name);
  const cat = await prisma.category.upsert({
    where: { organizationId_slug: { organizationId: orgId, slug } },
    update: {},
    create: {
      organizationId: orgId,
      parentId,
      name,
      slug,
      code,
      position,
    },
  });

  // Self closure
  await prisma.categoryClosure.upsert({
    where: { ancestorId_descendantId: { ancestorId: cat.id, descendantId: cat.id } },
    update: {},
    create: { ancestorId: cat.id, descendantId: cat.id, depth: 0 },
  });

  if (parentId) {
    const ancestors = await prisma.categoryClosure.findMany({ where: { descendantId: parentId } });
    for (const anc of ancestors) {
      await prisma.categoryClosure.upsert({
        where: { ancestorId_descendantId: { ancestorId: anc.ancestorId, descendantId: cat.id } },
        update: {},
        create: { ancestorId: anc.ancestorId, descendantId: cat.id, depth: anc.depth + 1 },
      });
    }
  }
  return cat;
}

const TREE: Array<{
  name: string;
  code: string;
  children: Array<{ name: string; code: string; children?: Array<{ name: string; code: string }> }>;
}> = [
  {
    name: 'Men',
    code: 'MEN',
    children: [
      {
        name: 'T-Shirts',
        code: 'MTSH',
        children: [
          { name: 'Oversized T-Shirts', code: 'MOVT' },
          { name: 'Polo Shirts', code: 'MPOL' },
          { name: 'Graphic T-Shirts', code: 'MGRT' },
          { name: 'Basic T-Shirts', code: 'MBST' },
        ],
      },
      { name: 'Casual Shirts', code: 'MCSH' },
      { name: 'Formal Shirts', code: 'MFSH' },
      { name: 'Hoodies', code: 'MHOD' },
      { name: 'Sweatshirts', code: 'MSWT' },
      { name: 'Jackets', code: 'MJKT' },
      { name: 'Coats', code: 'MCT' },
      { name: 'Jeans', code: 'MJNS' },
      { name: 'Trousers', code: 'MTRS' },
      { name: 'Chinos', code: 'MCHN' },
      { name: 'Cargo Pants', code: 'MCRG' },
      { name: 'Shorts', code: 'MSHR' },
      { name: 'Tracksuits', code: 'MTRK' },
      { name: 'Blazers', code: 'MBLZ' },
      { name: 'Kurtas', code: 'MKRT' },
      { name: 'Shalwar Kameez', code: 'MSKM' },
      { name: 'Waistcoats', code: 'MWCT' },
      { name: 'Unstitched Fabric', code: 'MUNS' },
    ],
  },
  {
    name: 'Women',
    code: 'WMN',
    children: [
      {
        name: 'Unstitched Clothing',
        code: 'WUNS',
        children: [
          { name: '1-Piece Suits', code: 'W1PC' },
          { name: '2-Piece Suits', code: 'W2PC' },
          { name: '3-Piece Suits', code: 'W3PC' },
          { name: 'Lawn Suits', code: 'WLWN' },
        ],
      },
      { name: 'Stitched Clothing', code: 'WSTC' },
      { name: 'Kurtis', code: 'WKRT' },
      { name: 'Formal Wear', code: 'WFRM' },
      { name: 'Bridal Wear', code: 'WBRD' },
      { name: 'Abayas', code: 'WABY' },
      { name: 'Hijabs', code: 'WHJB' },
      { name: 'Dupattas', code: 'WDPT' },
      { name: 'Sarees', code: 'WSAR' },
      { name: 'Dresses', code: 'WDRS' },
      { name: 'Tops', code: 'WTOP' },
      { name: 'T-Shirts', code: 'WTSH' },
      { name: 'Jeans', code: 'WJNS' },
      { name: 'Trousers', code: 'WTRS' },
      { name: 'Palazzo Pants', code: 'WPLZ' },
      { name: 'Jackets', code: 'WJKT' },
    ],
  },
  {
    name: 'Kids',
    code: 'KID',
    children: [
      { name: 'Baby Clothing', code: 'KBBY' },
      { name: 'Boys Clothing', code: 'KBOY' },
      { name: 'Girls Clothing', code: 'KGRL' },
      { name: 'Eastern Wear', code: 'KEST' },
      { name: 'Western Wear', code: 'KWST' },
      { name: 'Sets', code: 'KSET' },
    ],
  },
  {
    name: 'Accessories',
    code: 'ACC',
    children: [
      { name: 'Handbags', code: 'HBAG' },
      { name: 'Belts', code: 'BELT' },
      { name: 'Wallets', code: 'WALT' },
      { name: 'Caps', code: 'CAPS' },
      { name: 'Scarves', code: 'SCRF' },
      { name: 'Socks', code: 'SOCK' },
      { name: 'Footwear', code: 'SHOE' },
    ],
  },
];

const FABRICS = [
  ['Cotton', 'CTN', [{ material: 'Cotton', percent: 100 }], 180, 'All Season'],
  ['Organic Cotton', 'OCT', [{ material: 'Organic Cotton', percent: 100 }], 190, 'All Season'],
  ['Combed Cotton', 'CCT', [{ material: 'Combed Cotton', percent: 100 }], 220, 'All Season'],
  ['Cotton Elastane Jersey', 'CEJ', [{ material: 'Cotton', percent: 95 }, { material: 'Elastane', percent: 5 }], 240, 'All Season'],
  ['Lawn', 'LWN', [{ material: 'Cotton', percent: 100 }], 95, 'Summer'],
  ['Premium Lawn', 'PLW', [{ material: 'Combed Cotton', percent: 100 }], 105, 'Summer'],
  ['Cotton Lawn', 'CLW', [{ material: 'Cotton', percent: 100 }], 100, 'Summer'],
  ['Khaddar', 'KHD', [{ material: 'Cotton', percent: 100 }], 230, 'Winter'],
  ['Cambric', 'CMB', [{ material: 'Cotton', percent: 100 }], 145, 'Spring/Autumn'],
  ['Chiffon', 'CHF', [{ material: 'Polyester', percent: 100 }], 70, 'All Season'],
  ['Silk', 'SLK', [{ material: 'Silk', percent: 100 }], 110, 'All Season'],
  ['Raw Silk', 'RSL', [{ material: 'Raw Silk', percent: 100 }], 140, 'All Season'],
  ['Georgette', 'GRG', [{ material: 'Polyester', percent: 100 }], 85, 'All Season'],
  ['Organza', 'ORG', [{ material: 'Silk', percent: 100 }], 60, 'Festive'],
  ['Velvet', 'VLV', [{ material: 'Polyester', percent: 92 }, { material: 'Elastane', percent: 8 }], 320, 'Winter'],
  ['Linen', 'LIN', [{ material: 'Linen', percent: 100 }], 160, 'Summer'],
  ['Denim', 'DNM', [{ material: 'Cotton', percent: 98 }, { material: 'Elastane', percent: 2 }], 380, 'All Season'],
  ['French Terry', 'FTR', [{ material: 'Cotton', percent: 100 }], 320, 'Autumn/Winter'],
  ['Fleece', 'FLC', [{ material: 'Cotton', percent: 80 }, { material: 'Polyester', percent: 20 }], 360, 'Winter'],
  ['Polyester', 'PLY', [{ material: 'Polyester', percent: 100 }], 150, 'All Season'],
  ['Viscose', 'VSC', [{ material: 'Viscose', percent: 100 }], 135, 'Summer'],
  ['Rayon', 'RYN', [{ material: 'Rayon', percent: 100 }], 130, 'Summer'],
  ['Wool', 'WOL', [{ material: 'Wool', percent: 100 }], 310, 'Winter'],
  ['Cashmere', 'CSH', [{ material: 'Cashmere', percent: 100 }], 260, 'Winter'],
  ['Satin', 'STN', [{ material: 'Polyester', percent: 100 }], 120, 'All Season'],
  ['Twill', 'TWL', [{ material: 'Cotton', percent: 100 }], 260, 'All Season'],
  ['Pique', 'PIQ', [{ material: 'Cotton', percent: 100 }], 210, 'Summer'],
  ['Jacquard', 'JCQ', [{ material: 'Cotton', percent: 70 }, { material: 'Polyester', percent: 30 }], 220, 'Festive'],
  ['Dobby', 'DBY', [{ material: 'Cotton', percent: 100 }], 155, 'Summer'],
  ['Leather', 'LTH', [{ material: 'Leather', percent: 100 }], null, 'All Season'],
  ['Faux Leather', 'FLX', [{ material: 'PU', percent: 100 }], null, 'All Season'],
] as const;

const COLORS = [
  ['Black', 'BLK', 'Black', '#101010'],
  ['Obsidian', 'OBS', 'Black', '#1B1B1F'],
  ['Pure White', 'WHT', 'White', '#FFFFFF'],
  ['Ivory', 'IVR', 'White', '#F8F5EF'],
  ['Off-White', 'OFW', 'White', '#F2EFE9'],
  ['Sand', 'SND', 'Beige', '#D8C8B4'],
  ['Beige', 'BGE', 'Beige', '#E3D5C3'],
  ['Camel', 'CML', 'Brown', '#C19A6B'],
  ['Chocolate Brown', 'BRN', 'Brown', '#4A3122'],
  ['Navy Blue', 'NVY', 'Blue', '#1B2A4A'],
  ['Royal Blue', 'RBL', 'Blue', '#2878FF'],
  ['Powder Blue', 'PBL', 'Blue', '#C8D5E3'],
  ['Sky Blue', 'SBL', 'Blue', '#8BBCE5'],
  ['Olive Green', 'OLV', 'Green', '#5D6644'],
  ['Sage', 'SGE', 'Green', '#9BA88D'],
  ['Emerald', 'EMR', 'Green', '#10B83F'],
  ['Maroon', 'MRN', 'Red', '#6B1D2A'],
  ['Crimson', 'CRM', 'Red', '#C92A2A'],
  ['Dusty Pink', 'DPK', 'Pink', '#D98C9B'],
  ['Blush', 'BLS', 'Pink', '#F2CFD6'],
  ['Charcoal', 'CHC', 'Grey', '#3A3B40'],
  ['Slate Grey', 'SLG', 'Grey', '#7D828C'],
  ['Mustard', 'MST', 'Yellow', '#D4A024'],
  ['Plum', 'PLM', 'Purple', '#5E3A64'],
] as const;

const SIZES = [
  // Alpha
  ['XXS', 'XXS', 'ALPHA', 0],
  ['XS', 'XS', 'ALPHA', 1],
  ['S', 'S', 'ALPHA', 2],
  ['M', 'M', 'ALPHA', 3],
  ['L', 'L', 'ALPHA', 4],
  ['XL', 'XL', 'ALPHA', 5],
  ['XXL', 'XXL', 'ALPHA', 6],
  ['3XL', '3XL', 'ALPHA', 7],
  // Numeric (Jeans / Trousers)
  ['28', 'W28', 'NUMERIC', 10],
  ['30', 'W30', 'NUMERIC', 11],
  ['32', 'W32', 'NUMERIC', 12],
  ['34', 'W34', 'NUMERIC', 13],
  ['36', 'W36', 'NUMERIC', 14],
  ['38', 'W38', 'NUMERIC', 15],
  ['40', 'W40', 'NUMERIC', 16],
  // Shoes UK
  ['UK 6', 'UK6', 'SHOES', 20],
  ['UK 7', 'UK7', 'SHOES', 21],
  ['UK 8', 'UK8', 'SHOES', 22],
  ['UK 9', 'UK9', 'SHOES', 23],
  ['UK 10', 'UK10', 'SHOES', 24],
  // Other
  ['Free Size', 'FREE', 'OTHER', 30],
  ['One Size', 'ONE', 'OTHER', 31],
] as const;

async function main() {
  const org = await prisma.organization.findFirst({ where: { slug: 'fieldwork-supply' } });
  if (!org) throw new Error('Organization fieldwork-supply not found; run main seed first.');

  let catCount = 0;
  for (let i = 0; i < TREE.length; i++) {
    const root = TREE[i];
    const r = await upsertCategoryWithClosure(org.id, root.name, root.code, null, '', i);
    catCount++;
    for (let j = 0; j < root.children.length; j++) {
      const child = root.children[j];
      const c = await upsertCategoryWithClosure(org.id, child.name, child.code, r.id, root.code, j);
      catCount++;
      if (child.children) {
        for (let k = 0; k < child.children.length; k++) {
          const grand = child.children[k];
          await upsertCategoryWithClosure(org.id, grand.name, grand.code, c.id, child.code, k);
          catCount++;
        }
      }
    }
  }

  for (const [name, code, composition, gsm, season] of FABRICS) {
    await prisma.fabric.upsert({
      where: { organizationId_code: { organizationId: org.id, code } },
      update: {},
      create: {
        organizationId: org.id,
        name,
        code,
        composition: [...composition],
        gsm: gsm ?? undefined,
        season,
      },
    });
  }

  for (const [name, code, family, hex] of COLORS) {
    await prisma.color.upsert({
      where: { organizationId_code: { organizationId: org.id, code } },
      update: {},
      create: { organizationId: org.id, name, code, family, hex },
    });
  }

  for (const [label, code, sizeGroup, position] of SIZES) {
    await prisma.size.upsert({
      where: { organizationId_code: { organizationId: org.id, code } },
      update: {},
      create: { organizationId: org.id, label, code, sizeGroup, position },
    });
  }

  // Starter Size Chart (idempotent check)
  const existingChart = await prisma.sizeChart.findFirst({
    where: { organizationId: org.id, name: "Men's Oversized T-Shirt (Standard)" },
  });
  if (!existingChart) {
    await prisma.sizeChart.create({
      data: {
        organizationId: org.id,
        name: "Men's Oversized T-Shirt (Standard)",
        categoryHint: 'T-Shirts',
        measurementType: 'GARMENT',
        baseUnit: 'CM',
        measurements: {
          create: [
            { sizeLabel: 'S', dimension: 'Chest', valueCm: 108 },
            { sizeLabel: 'M', dimension: 'Chest', valueCm: 114 },
            { sizeLabel: 'L', dimension: 'Chest', valueCm: 120 },
            { sizeLabel: 'XL', dimension: 'Chest', valueCm: 126 },
            { sizeLabel: 'S', dimension: 'Length', valueCm: 70 },
            { sizeLabel: 'M', dimension: 'Length', valueCm: 72 },
            { sizeLabel: 'L', dimension: 'Length', valueCm: 74 },
            { sizeLabel: 'XL', dimension: 'Length', valueCm: 76 },
          ],
        },
      },
    });
  }

  console.log(
    `Catalog seed complete: ${catCount} categories, ${FABRICS.length} fabrics, ${COLORS.length} colors, ${SIZES.length} sizes.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
