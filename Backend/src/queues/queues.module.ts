import { Module } from '@nestjs/common';

/**
 * Background queues foundation (BullMQ).
 * Queue registrations are activated when REDIS_ENABLED=true and business modules are added.
 */
@Module({})
export class QueuesModule { }
