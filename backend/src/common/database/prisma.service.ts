import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    if (process.env.SKIP_DB_CONNECT === 'true') return;
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  async updatePointLocation(
    table: 'farmer_profiles' | 'service_provider_profiles',
    column: 'home_location' | 'base_location',
    recordId: string,
    latitude: number | null | undefined,
    longitude: number | null | undefined,
  ): Promise<void> {
    if (latitude == null || longitude == null) {
      return;
    }
    if (table === 'farmer_profiles' && column === 'home_location') {
      await this.$executeRaw`
        UPDATE farmer_profiles
        SET home_location = ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
        WHERE id = ${recordId}::uuid
      `;
    } else if (table === 'service_provider_profiles' && column === 'base_location') {
      await this.$executeRaw`
        UPDATE service_provider_profiles
        SET base_location = ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography
        WHERE id = ${recordId}::uuid
      `;
    }
  }
}
