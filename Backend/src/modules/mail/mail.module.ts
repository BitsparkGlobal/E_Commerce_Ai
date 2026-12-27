import { Global, Module } from '@nestjs/common';
import { EmailTemplateService } from './email-template.service';
import { MailService } from './mail.service';

@Global()
@Module({
  providers: [EmailTemplateService, MailService],
  exports: [EmailTemplateService, MailService],
})
export class MailModule {}
