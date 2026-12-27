import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class UpdateAdminPreferencesDto {
  @ApiPropertyOptional({ enum: ['hidden', 'compact', 'expanded'] })
  @IsOptional()
  @IsIn(['hidden', 'compact', 'expanded'])
  sidebarMode?: 'hidden' | 'compact' | 'expanded';

  @ApiPropertyOptional({ example: '/admin/dashboard' })
  @IsOptional()
  @IsString()
  @MaxLength(180)
  defaultLandingRoute?: string;

  @ApiPropertyOptional({ enum: ['compact', 'comfortable', 'spacious'] })
  @IsOptional()
  @IsIn(['compact', 'comfortable', 'spacious'])
  tableDensity?: 'compact' | 'comfortable' | 'spacious';

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  dashboardConfig?: Record<string, unknown>;
}

export class AddFavoriteDto {
  @ApiProperty({ example: 'M02' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  moduleId!: string;
}

export class RecordRecentModuleDto {
  @ApiProperty({ example: 'M02' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  moduleId!: string;

  @ApiProperty({ example: '/admin/products' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  path!: string;

  @ApiProperty({ example: 'Product Management' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(140)
  title!: string;
}

export class SetActiveStoreDto {
  @ApiPropertyOptional({ nullable: true, description: 'Store UUID or null for all authorized stores' })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  storeId?: string | null;
}

export class CreateSavedViewDto {
  @ApiProperty({ example: 'M02' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  moduleId!: string;

  @ApiProperty({ example: 'Low stock items' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiProperty()
  @IsObject()
  config!: Record<string, unknown>;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isShared?: boolean;
}

export class UpdateSavedViewDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isShared?: boolean;
}
