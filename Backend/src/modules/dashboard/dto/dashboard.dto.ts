import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class DashboardQueryDto {
  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional({ example: 'Asia/Karachi' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(36)
  storeId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(36)
  brandId?: string;

  @ApiPropertyOptional({ example: 'USD' })
  @IsOptional()
  @IsString()
  @MaxLength(3)
  currency?: string;

  @ApiPropertyOptional({ enum: ['hourly', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly'] })
  @IsOptional()
  @IsIn(['hourly', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly'])
  interval?: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';

  @ApiPropertyOptional({ default: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SaveDashboardLayoutDto {
  @ApiPropertyOptional({ default: 2 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  version?: number;

  @ApiProperty({ type: [String], example: ['kpi_revenue', 'kpi_orders', 'kpi_customers'] })
  @IsArray()
  @IsString({ each: true })
  visibleWidgets!: string[];

  @ApiProperty({ type: [String] })
  @IsArray()
  @IsString({ each: true })
  widgetOrder!: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  widgetSpans?: Record<string, number>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  widgetHeights?: Record<string, string>;

  @ApiPropertyOptional({ example: 'last_30_days' })
  @IsOptional()
  @IsString()
  defaultDateRange?: string;
}

export class CreateFilterPresetDto {
  @ApiProperty({ example: 'Q4 Pakistan Online' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiProperty()
  @IsObject()
  config!: Record<string, unknown>;
}

export class ExportDashboardDto {
  @ApiProperty({ enum: ['csv', 'xlsx', 'pdf'] })
  @IsIn(['csv', 'xlsx', 'pdf'])
  format!: 'csv' | 'xlsx' | 'pdf';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  startDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  endDate?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  storeId?: string;
}
