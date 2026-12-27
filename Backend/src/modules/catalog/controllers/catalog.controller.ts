import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import {
  CreateCategoryDto,
  CreateCollectionDto,
  CreateColorDto,
  CreateFabricDto,
  CreateProductDto,
  CreateSizeChartDto,
  CreateSizeDto,
  GenerateVariantsDto,
  ListProductsQueryDto,
  MoveCategoryDto,
  PricingCalculateDto,
  SkuGenerateDto,
  TransitionProductDto,
  UpdateProductDto,
  UpdateVariantDto,
} from '../dto/catalog.dto';
import { CatalogService } from '../services/catalog.service';

@ApiTags('Catalog — M02 Products, M03 Variants, M04 Categories & Collections')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  // ---- M02 Products ----
  @Get('products')
  listProducts(@CurrentUser() user: AuthenticatedUser, @Query() query: ListProductsQueryDto) {
    return this.catalog.listProducts(user, query);
  }

  @Post('products')
  createProduct(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateProductDto) {
    return this.catalog.createProduct(user, dto);
  }

  @Get('products/:id')
  getProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.catalog.getProduct(user, id);
  }

  @Patch('products/:id')
  updateProduct(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ) {
    return this.catalog.updateProduct(user, id, dto);
  }

  @Delete('products/:id')
  deleteProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.catalog.deleteProduct(user, id);
  }

  @Post('products/:id/duplicate')
  duplicateProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.catalog.duplicateProduct(user, id);
  }

  @Post('products/:id/validate')
  validateProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.catalog.validateForPublish(user, id);
  }

  @Post('products/:id/submit')
  submitProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'PENDING_REVIEW', dto);
  }

  @Post('products/:id/approve')
  approveProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'APPROVED', dto);
  }

  @Post('products/:id/reject')
  rejectProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'DRAFT', dto);
  }

  @Post('products/:id/publish')
  publishProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'PUBLISHED', dto);
  }

  @Post('products/:id/schedule')
  scheduleProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'SCHEDULED', dto);
  }

  @Post('products/:id/archive')
  archiveProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'ARCHIVED', dto);
  }

  @Post('products/:id/restore')
  restoreProduct(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string, @Body() dto: TransitionProductDto) {
    return this.catalog.transitionStatus(user, id, 'DRAFT', dto);
  }

  // ---- M03 Variants ----
  @Get('products/:id/variants')
  listProductVariants(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.catalog.listVariants(user, id);
  }

  @Post('products/:id/variants/preview')
  previewVariants(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: GenerateVariantsDto,
  ) {
    return this.catalog.previewVariants(user, id, dto);
  }

  @Post('products/:id/variants/generate')
  generateVariants(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: GenerateVariantsDto,
  ) {
    return this.catalog.generateVariants(user, id, dto);
  }

  @Get('variants')
  listAllVariants(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listVariants(user);
  }

  @Patch('variants/:variantId')
  updateVariant(
    @CurrentUser() user: AuthenticatedUser,
    @Param('variantId') variantId: string,
    @Body() dto: UpdateVariantDto,
  ) {
    return this.catalog.updateVariant(user, variantId, dto);
  }

  // ---- M04 Categories & Collections ----
  @Get('catalog/categories')
  listCategories(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listCategories(user);
  }

  @Post('catalog/categories')
  createCategory(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCategoryDto) {
    return this.catalog.createCategory(user, dto);
  }

  @Post('catalog/categories/:id/move')
  moveCategory(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: MoveCategoryDto,
  ) {
    return this.catalog.moveCategory(user, id, dto.parentId ?? null);
  }

  @Get('catalog/collections')
  listCollections(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listCollections(user);
  }

  @Post('catalog/collections')
  createCollection(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCollectionDto) {
    return this.catalog.createCollection(user, dto);
  }

  @Post('catalog/collections/:id/evaluate')
  evaluateCollection(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query('commit') commit?: string,
  ) {
    return this.catalog.evaluateCollection(user, id, commit === 'true');
  }

  // ---- Fashion Reference Libraries ----
  @Get('catalog/colors')
  listColors(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listColors(user);
  }

  @Post('catalog/colors')
  createColor(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateColorDto) {
    return this.catalog.createColor(user, dto);
  }

  @Get('catalog/sizes')
  listSizes(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listSizes(user);
  }

  @Post('catalog/sizes')
  createSize(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSizeDto) {
    return this.catalog.createSize(user, dto);
  }

  @Get('catalog/fabrics')
  listFabrics(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listFabrics(user);
  }

  @Post('catalog/fabrics')
  createFabric(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateFabricDto) {
    return this.catalog.createFabric(user, dto);
  }

  @Get('catalog/size-charts')
  listSizeCharts(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listSizeCharts(user);
  }

  @Post('catalog/size-charts')
  createSizeChart(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSizeChartDto) {
    return this.catalog.createSizeChart(user, dto);
  }

  // ---- Stats, Health, Pricing, SKU, Barcode & AI Tools ----
  @Get('catalog/stats')
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.getStats(user);
  }

  @Get('catalog/health')
  health(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.getHealth(user);
  }

  @Post('catalog/health/duplicates')
  duplicates(@CurrentUser() user: AuthenticatedUser, @Body() body: { name: string }) {
    return this.catalog.findDuplicates(user, body.name ?? '');
  }

  @Post('catalog/pricing/calculate')
  @ApiOperation({ summary: 'Authoritative Decimal.js pricing & margin calculator' })
  calculatePricing(@Body() dto: PricingCalculateDto) {
    return this.catalog.calculatePricing(dto);
  }

  @Post('catalog/sku/generate')
  generateSku(@CurrentUser() user: AuthenticatedUser, @Body() dto: SkuGenerateDto) {
    return this.catalog.generateSku(user, dto);
  }

  @Post('catalog/barcodes/validate')
  validateBarcode(@Body() body: { code: string }) {
    return this.catalog.validateBarcode(body.code ?? '');
  }

  @Get('catalog/tools')
  @ApiOperation({ summary: 'AI-ready typed business tool registry (20 catalog tools)' })
  aiTools() {
    return this.catalog.getAiTools();
  }

  @Get('catalog/brands')
  listBrands(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listBrands(user);
  }

  @Post('catalog/brands')
  createBrand(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { name: string; description?: string },
  ) {
    return this.catalog.createBrand(user, body);
  }

  @Get('catalog/tags')
  listTags(@CurrentUser() user: AuthenticatedUser) {
    return this.catalog.listTags(user);
  }

  @Post('catalog/tags')
  createTag(@CurrentUser() user: AuthenticatedUser, @Body() body: { name: string }) {
    return this.catalog.createTag(user, body);
  }

  @Get('catalog/product-form-schema')
  @ApiOperation({ summary: 'Resolve dynamic category-driven product form schema & conditional attributes' })
  productFormSchema(
    @CurrentUser() user: AuthenticatedUser,
    @Query('categoryId') categoryId?: string,
  ) {
    return this.catalog.resolveProductFormSchema(user, categoryId);
  }
}
