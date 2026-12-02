import { IsBoolean } from 'class-validator';

export class SetDevModeDto {
  @IsBoolean()
  enabled!: boolean;
}
