import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ListProductsQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() status?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() categoryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() productType?: string;
  @ApiPropertyOptional({ default: 1 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional({ default: 25 }) @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit?: number;
  @ApiPropertyOptional() @IsOptional() @IsIn(['updatedAt', 'createdAt', 'name', 'sellingPrice', 'completenessScore']) sortBy?: string;
  @ApiPropertyOptional() @IsOptional() @IsIn(['asc', 'desc']) sortDir?: 'asc' | 'desc';
}

export class CreateProductDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(220) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(64) productCode?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(220) slug?: string;
  @ApiPropertyOptional({ default: 'CLOTHING' }) @IsOptional() @IsString() productType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() brandId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() templateId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() primaryCategoryId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() sizeChartId?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) shortDescription?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gender?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() season?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() occasion?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fitType?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) gsm?: number;
  @ApiPropertyOptional() @IsOptional() @IsArray() fabricComposition?: Array<{ material: string; percent: number }>;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) costPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) sellingPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) compareAtPrice?: number;
  @ApiPropertyOptional({ default: 'PKR' }) @IsOptional() @IsString() @MaxLength(3) currency?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) weightGrams?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() seoTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() seoDescription?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isFeatured?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isNewArrival?: boolean;
}

export class UpdateProductDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(220) name?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(220) slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() productType?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() primaryCategoryId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() sizeChartId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() shortDescription?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() gender?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() season?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() fitType?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) gsm?: number;
  @ApiPropertyOptional() @IsOptional() @IsArray() fabricComposition?: Array<{ material: string; percent: number }>;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) costPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) sellingPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) compareAtPrice?: number | null;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) weightGrams?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() seoTitle?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() seoDescription?: string;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isFeatured?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isNewArrival?: boolean;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) expectedVersion?: number;
}

export class TransitionProductDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(500) reason?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() scheduledPublishAt?: string;
}

export class VariantAxisInputDto {
  @IsString() @IsNotEmpty() name!: string;
  @IsString() @IsNotEmpty() code!: string;
  @IsArray() values!: Array<{ label: string; code: string; swatchHex?: string }>;
}

export class GenerateVariantsDto {
  @ApiProperty({ type: [VariantAxisInputDto] }) @IsArray() axes!: VariantAxisInputDto[];
  @ApiPropertyOptional() @IsOptional() @IsArray() excludedPairs?: Array<[string, string]>;
  @ApiPropertyOptional() @IsOptional() @IsString() categoryCode?: string;
}

export class UpdateVariantDto {
  @ApiPropertyOptional() @IsOptional() @IsString() sku?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() barcode?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) costPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) sellingPrice?: number;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isActive?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isExcluded?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsObject() metadata?: Record<string, unknown>;
}

export class CreateCategoryDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(140) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() slug?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() code?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() parentId?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
}

export class MoveCategoryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() parentId?: string | null;
}

export class CreateCollectionDto {
  @ApiProperty() @IsString() @IsNotEmpty() @MaxLength(160) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() slug?: string;
  @ApiPropertyOptional({ default: 'MANUAL' }) @IsOptional() @IsString() type?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() description?: string;
  @ApiPropertyOptional() @IsOptional() @IsObject() ruleAst?: Record<string, unknown>;
}

export class CreateColorDto {
  @ApiProperty() @IsString() @IsNotEmpty() name!: string;
  @ApiProperty() @IsString() @IsNotEmpty() code!: string;
  @ApiProperty() @IsString() @IsNotEmpty() family!: string;
  @ApiProperty({ example: '#101010' }) @IsString() @IsNotEmpty() hex!: string;
}

export class CreateSizeDto {
  @ApiProperty() @IsString() @IsNotEmpty() label!: string;
  @ApiProperty() @IsString() @IsNotEmpty() code!: string;
  @ApiPropertyOptional({ default: 'ALPHA' }) @IsOptional() @IsString() sizeGroup?: string;
  @ApiPropertyOptional({ default: 0 }) @IsOptional() @Type(() => Number) @IsInt() position?: number;
}

export class CreateFabricDto {
  @ApiProperty() @IsString() @IsNotEmpty() name!: string;
  @ApiProperty() @IsString() @IsNotEmpty() code!: string;
  @ApiProperty() @IsArray() composition!: Array<{ material: string; percent: number }>;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() gsm?: number;
  @ApiPropertyOptional() @IsOptional() @IsString() season?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() weave?: string;
}

export class CreateSizeChartDto {
  @ApiProperty() @IsString() @IsNotEmpty() name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() categoryHint?: string;
  @ApiPropertyOptional({ default: 'GARMENT' }) @IsOptional() @IsIn(['BODY', 'GARMENT']) measurementType?: string;
  @ApiProperty() @IsArray() measurements!: Array<{ sizeLabel: string; dimension: string; valueCm: number; toleranceCm?: number }>;
}

export class PricingCalculateDto {
  @ApiProperty() @Type(() => Number) @IsNumber() @Min(0) costPrice!: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) sellingPrice?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(99.9) targetMarginPercent?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsNumber() @Min(0) targetMarkupPercent?: number;
}

export class SkuGenerateDto {
  @ApiPropertyOptional({ default: 'FRM' }) @IsOptional() @IsString() brand?: string;
  @ApiPropertyOptional({ default: 'GEN' }) @IsOptional() @IsString() category?: string;
  @ApiPropertyOptional({ default: 'STY' }) @IsOptional() @IsString() style?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() color?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() size?: string;
}
