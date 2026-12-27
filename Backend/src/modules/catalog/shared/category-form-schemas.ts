export type DynamicFieldType =
  | 'select'
  | 'multi_select'
  | 'number'
  | 'text'
  | 'toggle'
  | 'dimension';

export interface DynamicAttributeField {
  key: string;
  label: string;
  fieldType: DynamicFieldType;
  required?: boolean;
  unit?: string;
  placeholder?: string;
  options?: string[];
  showWhen?: { field: string; equals: string | string[] };
}

export interface CategoryFormTemplate {
  templateKey: string;
  label: string;
  description: string;
  sizeGroup: 'ALPHA' | 'NUMERIC' | 'SHOES' | 'OTHER' | 'NONE';
  showPieceEditor: boolean;
  showFabricComposition: boolean;
  showClothingSizes: boolean;
  fields: DynamicAttributeField[];
}

export const CATEGORY_FORM_TEMPLATES: Record<string, CategoryFormTemplate> = {
  tshirt: {
    templateKey: 'tshirt',
    label: 'T-Shirt & Knit Tops',
    description: 'Neckline, GSM, sleeves, fit, pattern, and conditional print/embroidery fields.',
    sizeGroup: 'ALPHA',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'fitType', label: 'Fit Type', fieldType: 'select', required: true, options: ['Regular Fit', 'Slim Fit', 'Relaxed Fit', 'Oversized Fit', 'Boxy Fit', 'Athletic Fit'] },
      { key: 'neckType', label: 'Neckline', fieldType: 'select', required: true, options: ['Crew Neck', 'Round Neck', 'V-Neck', 'Polo Neck', 'Henley Neck', 'High Neck', 'Mock Neck'] },
      { key: 'sleeveType', label: 'Sleeve Type', fieldType: 'select', required: true, options: ['Short Sleeve', 'Half Sleeve', 'Full Sleeve', 'Three Quarter', 'Sleeveless', 'Drop Shoulder', 'Raglan'] },
      { key: 'gsm', label: 'Fabric Weight (GSM)', fieldType: 'number', required: true, unit: 'GSM', placeholder: '240' },
      { key: 'pattern', label: 'Pattern', fieldType: 'select', options: ['Solid', 'Graphic', 'Striped', 'Checked', 'Printed', 'Embroidered', 'Color Block', 'Tie Dye'] },
      { key: 'printTechnique', label: 'Print Technique', fieldType: 'select', options: ['Screen Print', 'DTG', 'Puff Print', 'Sublimation', 'Heat Transfer'], showWhen: { field: 'pattern', equals: ['Printed', 'Graphic'] } },
      { key: 'embroideryType', label: 'Embroidery Type', fieldType: 'select', options: ['Flat Stitch', '3D Puff', 'Chain Stitch', 'Applique'], showWhen: { field: 'pattern', equals: 'Embroidered' } },
      { key: 'stretchability', label: 'Stretchability', fieldType: 'select', options: ['None', 'Low', 'Medium', 'High'] },
      { key: 'garmentLength', label: 'Garment Length', fieldType: 'select', options: ['Cropped', 'Regular', 'Longline', 'Hip Length'] },
      { key: 'transparency', label: 'Transparency', fieldType: 'select', options: ['Opaque', 'Slightly Sheer', 'Sheer'] },
      { key: 'hemType', label: 'Hem Type', fieldType: 'select', options: ['Straight', 'Split Hem', 'Curved', 'Raw'] },
    ],
  },
  jeans: {
    templateKey: 'jeans',
    label: 'Jeans & Trousers',
    description: 'Waist, inseam, rise, leg fit, stretch, wash, and pocket specs.',
    sizeGroup: 'NUMERIC',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'legFit', label: 'Leg Fit', fieldType: 'select', required: true, options: ['Skinny', 'Slim', 'Straight', 'Relaxed', 'Baggy', 'Wide Leg', 'Bootcut', 'Tapered', 'Cargo'] },
      { key: 'rise', label: 'Rise', fieldType: 'select', required: true, options: ['Low Rise', 'Mid Rise', 'High Rise'] },
      { key: 'washType', label: 'Wash Type', fieldType: 'select', options: ['Raw', 'Dark Wash', 'Light Wash', 'Acid Wash', 'Stone Wash', 'Faded', 'Distressed'] },
      { key: 'inseam', label: 'Inseam Length', fieldType: 'select', options: ['28 in', '30 in', '32 in', '34 in', '36 in'] },
      { key: 'denimWeightOz', label: 'Fabric Weight (oz)', fieldType: 'number', unit: 'oz', placeholder: '12.5' },
      { key: 'stretchPercent', label: 'Stretch %', fieldType: 'number', unit: '%', placeholder: '2' },
      { key: 'closureType', label: 'Closure', fieldType: 'select', options: ['Button Fly', 'Zip Fly', 'Drawstring', 'Elastic Waist'] },
      { key: 'pockets', label: 'Number of Pockets', fieldType: 'select', options: ['2', '4', '5', '6+'] },
      { key: 'beltLoops', label: 'Belt Loops', fieldType: 'toggle' },
      { key: 'distressedDetails', label: 'Distressed Details', fieldType: 'toggle' },
    ],
  },
  shirt: {
    templateKey: 'shirt',
    label: 'Casual & Formal Shirts',
    description: 'Collar, cuffs, button style, placket, and occasion specifications.',
    sizeGroup: 'ALPHA',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'collarType', label: 'Collar Type', fieldType: 'select', required: true, options: ['Spread', 'Point', 'Button-Down', 'Band / Mandarin', 'Cutaway', 'Cuban'] },
      { key: 'cuffType', label: 'Cuff Type', fieldType: 'select', options: ['Single Barrel', 'Double French', 'Convertible', 'No Cuff'] },
      { key: 'sleeveLength', label: 'Sleeve Length', fieldType: 'select', required: true, options: ['Full Sleeve', 'Half Sleeve', 'Short Sleeve'] },
      { key: 'fitType', label: 'Fit', fieldType: 'select', options: ['Regular Fit', 'Slim Fit', 'Tailored Fit', 'Relaxed Fit'] },
      { key: 'buttonType', label: 'Button Type', fieldType: 'select', options: ['Mother of Pearl', 'Horn', 'Resin', 'Snap', 'Concealed'] },
      { key: 'placketType', label: 'Placket Type', fieldType: 'select', options: ['Standard', 'French', 'Hidden / Fly Front'] },
      { key: 'pocketConfig', label: 'Pocket', fieldType: 'select', options: ['None', 'Single Chest', 'Dual Chest'] },
      { key: 'pattern', label: 'Pattern', fieldType: 'select', options: ['Solid', 'Striped', 'Checked', 'Printed', 'Textured'] },
    ],
  },
  hoodie: {
    templateKey: 'hoodie',
    label: 'Hoodies, Sweatshirts & Jackets',
    description: 'Outer material, lining, filling, hood type, closure, and weather resistance.',
    sizeGroup: 'ALPHA',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'hoodType', label: 'Hood Type', fieldType: 'select', options: ['None', 'Attached Drawstring', 'Double-Lined', 'Detachable', 'Zip-Hood'] },
      { key: 'outerMaterial', label: 'Outer Material', fieldType: 'text', placeholder: 'Brushed Cotton Fleece / Nylon' },
      { key: 'innerLining', label: 'Inner Lining', fieldType: 'select', options: ['Unlined', 'Fleece', 'Sherpa', 'Quilted Polyester', 'Mesh', 'Satin'] },
      { key: 'fillingMaterial', label: 'Filling / Insulation', fieldType: 'select', options: ['None', 'Down', 'Synthetic Down', 'Polyfill'] },
      { key: 'closureType', label: 'Closure', fieldType: 'select', options: ['Pullover', 'Full Zipper', 'Half Zipper', 'Snap Buttons', 'Buttons'] },
      { key: 'pockets', label: 'Pockets', fieldType: 'select', options: ['Kangaroo Pocket', 'Side Zip Pockets', 'Welt Pockets', 'Chest + Side', 'None'] },
      { key: 'gsm', label: 'Fabric Weight (GSM)', fieldType: 'number', unit: 'GSM', placeholder: '360' },
      { key: 'waterResistant', label: 'Water Resistant', fieldType: 'toggle' },
      { key: 'windResistant', label: 'Wind Resistant', fieldType: 'toggle' },
    ],
  },
  kurta: {
    templateKey: 'kurta',
    label: "Men's Eastern Wear & Kurta",
    description: 'Collar, embroidery, length, stitching, and trouser/shalwar details.',
    sizeGroup: 'ALPHA',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'stitchStatus', label: 'Stitching', fieldType: 'select', required: true, options: ['Stitched', 'Unstitched'] },
      { key: 'pieces', label: 'Number of Pieces', fieldType: 'select', required: true, options: ['1-Piece', '2-Piece', '3-Piece'] },
      { key: 'collarStyle', label: 'Collar Style', fieldType: 'select', options: ['Ban Collar', 'Sherwani Collar', 'Mandarin', 'Shirt Collar', 'Round Neck'] },
      { key: 'embroidery', label: 'Embroidery', fieldType: 'select', options: ['Plain', 'Neckline Embroidered', 'Placket Embroidered', 'Heavy Embroidered'] },
      { key: 'kameezLength', label: 'Kameez Length', fieldType: 'text', placeholder: '42 inches' },
      { key: 'bottomType', label: 'Bottom Type', fieldType: 'select', options: ['None', 'Shalwar', 'Straight Trouser', 'Pajama', 'Aligarhi'] },
      { key: 'waistcoatIncluded', label: 'Waistcoat Included', fieldType: 'toggle' },
    ],
  },
  unstitched_suit: {
    templateKey: 'unstitched_suit',
    label: "Women's Unstitched Suit",
    description: 'Multi-piece fabric editor (Shirt, Trouser, Dupatta) with separate lengths & embroidery — no S/M/L sizes.',
    sizeGroup: 'NONE',
    showPieceEditor: true,
    showFabricComposition: false,
    showClothingSizes: false,
    fields: [
      { key: 'pieces', label: 'Number of Pieces', fieldType: 'select', required: true, options: ['1-Piece', '2-Piece', '3-Piece'] },
      { key: 'designCode', label: 'Design Code', fieldType: 'text', placeholder: 'LAWN-26-041' },
      { key: 'workType', label: 'Work Type', fieldType: 'select', required: true, options: ['Printed', 'Embroidered', 'Printed + Embroidered', 'Jacquard', 'Plain Dyed'] },
      { key: 'fabricQuality', label: 'Fabric Quality', fieldType: 'text', placeholder: 'Premium 90/70 Airjet Lawn' },
      { key: 'patchIncluded', label: 'Embroidered Patches Included', fieldType: 'toggle' },
      { key: 'careNotes', label: 'Care Instructions', fieldType: 'text', placeholder: 'Dry clean or gentle cold wash' },
    ],
  },
  stitched_suit: {
    templateKey: 'stitched_suit',
    label: "Women's Stitched Suit & Kurti",
    description: 'Pieces, fitting, neckline, sleeve style, embroidery, and lining details.',
    sizeGroup: 'ALPHA',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'pieces', label: 'Number of Pieces', fieldType: 'select', required: true, options: ['1-Piece', '2-Piece', '3-Piece'] },
      { key: 'fitting', label: 'Fitting', fieldType: 'select', options: ['Straight', 'A-Line', 'Flared', 'Relaxed', 'Tailored'] },
      { key: 'neckline', label: 'Neckline', fieldType: 'select', options: ['Round', 'V-Neck', 'Boat Neck', 'Ban Collar', 'Keyhole'] },
      { key: 'sleeveStyle', label: 'Sleeve Style', fieldType: 'select', options: ['Straight', 'Bell', 'Puff', 'Three Quarter', 'Full Sleeve', 'Sleeveless'] },
      { key: 'embroidery', label: 'Embroidery', fieldType: 'select', options: ['None', 'Threadwork', 'Zari', 'Sequins', 'Cutwork', 'Mirror Work'] },
      { key: 'trouserType', label: 'Trouser Type', fieldType: 'select', options: ['None', 'Straight Pants', 'Shalwar', 'Palazzo', 'Culottes', 'Farshi'] },
      { key: 'liningIncluded', label: 'Inner Lining Included', fieldType: 'toggle' },
    ],
  },
  abaya: {
    templateKey: 'abaya',
    label: 'Abaya & Modest Wear',
    description: 'Length, sleeve style, closure, lining, and drape fabric specs.',
    sizeGroup: 'ALPHA',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: true,
    fields: [
      { key: 'abayaLength', label: 'Abaya Length', fieldType: 'select', required: true, options: ['50 in', '52 in', '54 in', '56 in', '58 in', '60 in'] },
      { key: 'sleeveStyle', label: 'Sleeve Style', fieldType: 'select', options: ['Kimono', 'Umbrella', 'Cuffed', 'Pleated', 'Straight'] },
      { key: 'closureType', label: 'Closure', fieldType: 'select', options: ['Open Front', 'Snap Buttons', 'Hidden Zipper', 'Tie Belt'] },
      { key: 'liningIncluded', label: 'Lining Included', fieldType: 'toggle' },
      { key: 'hijabIncluded', label: 'Matching Hijab Included', fieldType: 'toggle' },
      { key: 'embellishment', label: 'Embellishment', fieldType: 'select', options: ['Plain', 'Beaded', 'Lace', 'Embroidered', 'Stonework'] },
    ],
  },
  saree: {
    templateKey: 'saree',
    label: 'Sarees',
    description: 'Saree length, blouse piece details, border, and fabric.',
    sizeGroup: 'OTHER',
    showPieceEditor: false,
    showFabricComposition: true,
    showClothingSizes: false,
    fields: [
      { key: 'sareeLength', label: 'Saree Length', fieldType: 'text', required: true, placeholder: '5.5 meters' },
      { key: 'blouseIncluded', label: 'Blouse Piece Included', fieldType: 'toggle' },
      { key: 'blouseLength', label: 'Blouse Piece Length', fieldType: 'text', placeholder: '0.8 meters', showWhen: { field: 'blouseIncluded', equals: 'true' } },
      { key: 'borderStyle', label: 'Border Style', fieldType: 'select', options: ['Zari', 'Embroidered', 'Printed', 'Lace', 'Sequined', 'Minimal'] },
      { key: 'drapeWeight', label: 'Drape Weight', fieldType: 'select', options: ['Lightweight', 'Medium', 'Heavy Festive'] },
    ],
  },
  shoes: {
    templateKey: 'shoes',
    label: 'Footwear',
    description: 'Shoe size system, upper/sole material, closure, and heel height.',
    sizeGroup: 'SHOES',
    showPieceEditor: false,
    showFabricComposition: false,
    showClothingSizes: true,
    fields: [
      { key: 'footwearType', label: 'Footwear Type', fieldType: 'select', required: true, options: ['Sneakers', 'Loafers', 'Boots', 'Formal', 'Sandals', 'Khussa', 'Heels'] },
      { key: 'sizeSystem', label: 'Size System', fieldType: 'select', required: true, options: ['UK', 'US', 'EU'] },
      { key: 'upperMaterial', label: 'Upper Material', fieldType: 'select', required: true, options: ['Leather', 'Faux Leather', 'Suede', 'Canvas', 'Mesh', 'Knit'] },
      { key: 'soleMaterial', label: 'Sole Material', fieldType: 'select', required: true, options: ['Rubber', 'EVA', 'TPR', 'Leather', 'PU'] },
      { key: 'closureType', label: 'Closure', fieldType: 'select', options: ['Lace-Up', 'Slip-On', 'Buckle', 'Zipper', 'Velcro'] },
      { key: 'heelHeight', label: 'Heel Height', fieldType: 'text', placeholder: '1.5 inches' },
      { key: 'toeShape', label: 'Toe Shape', fieldType: 'select', options: ['Round', 'Square', 'Pointed', 'Almond', 'Open Toe'] },
    ],
  },
  handbag: {
    templateKey: 'handbag',
    label: 'Handbags & Leather Accessories',
    description: 'Dimensions, compartments, strap, hardware, and material — no clothing measurements.',
    sizeGroup: 'OTHER',
    showPieceEditor: false,
    showFabricComposition: false,
    showClothingSizes: false,
    fields: [
      { key: 'bagStyle', label: 'Bag Style', fieldType: 'select', required: true, options: ['Tote', 'Crossbody', 'Shoulder Bag', 'Clutch', 'Backpack', 'Satchel', 'Top Handle'] },
      { key: 'outerMaterial', label: 'Material', fieldType: 'select', required: true, options: ['Full-Grain Leather', 'Faux Leather', 'Suede', 'Canvas', 'Nylon'] },
      { key: 'dimensions', label: 'Dimensions (L × W × H)', fieldType: 'text', required: true, placeholder: '28 × 12 × 20 cm' },
      { key: 'compartments', label: 'Compartments', fieldType: 'select', options: ['1', '2', '3', '4+'] },
      { key: 'strapType', label: 'Strap Type', fieldType: 'select', options: ['Adjustable Crossbody', 'Top Handle', 'Chain Strap', 'Detachable', 'Convertible'] },
      { key: 'closureType', label: 'Closure', fieldType: 'select', options: ['Zipper', 'Magnetic Snap', 'Turn Lock', 'Flap', 'Drawstring'] },
      { key: 'hardwareColor', label: 'Hardware Color', fieldType: 'select', options: ['Gold', 'Silver', 'Gunmetal', 'Rose Gold', 'Matte Black'] },
    ],
  },
};

export function resolveTemplateKeyFromCategory(categoryName: string, slug: string): string {
  const text = `${categoryName} ${slug}`.toLowerCase();
  if (text.includes('unstitched') || text.includes('lawn') || text.includes('1-piece') || text.includes('2-piece') || text.includes('3-piece')) {
    return 'unstitched_suit';
  }
  if (text.includes('stitched') || text.includes('kurti') || text.includes('bridal') || text.includes('party wear')) {
    return 'stitched_suit';
  }
  if (text.includes('abaya') || text.includes('hijab')) return 'abaya';
  if (text.includes('saree')) return 'saree';
  if (text.includes('shoe') || text.includes('footwear') || text.includes('boot') || text.includes('loafer')) return 'shoes';
  if (text.includes('bag') || text.includes('wallet') || text.includes('belt')) return 'handbag';
  if (text.includes('jean') || text.includes('trouser') || text.includes('chino') || text.includes('cargo') || text.includes('palazzo')) return 'jeans';
  if (text.includes('hoodie') || text.includes('sweatshirt') || text.includes('jacket') || text.includes('coat')) return 'hoodie';
  if (text.includes('kurta') || text.includes('shalwar') || text.includes('waistcoat') || text.includes('sherwani')) return 'kurta';
  if (text.includes('formal shirt') || text.includes('casual shirt') || (text.includes('shirt') && !text.includes('t-shirt'))) return 'shirt';
  return 'tshirt';
}
