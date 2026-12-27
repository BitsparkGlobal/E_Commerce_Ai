import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import type { AuthenticatedUser } from '../auth/decorators/auth.decorators';
import { normalizePakistanPhone } from '../orders/algorithms/order-algorithms';
import { toCanonicalCm } from '../customers/algorithms/crm-algorithms';

@Injectable()
export class CustomerAccountService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves the canonical permanent Customer record strictly from the verified
   * authenticated JWT user session. Never trusts client-supplied IDs.
   */
  async resolveOwnCustomer(user: AuthenticatedUser) {
    let customer = await this.prisma.customer.findFirst({
      where: { organizationId: user.organizationId, userId: user.id, status: { not: 'MERGED' } },
    });
    if (!customer) {
      const dbUser = await this.prisma.user.findUnique({ where: { id: user.id } });
      if (!dbUser) throw new NotFoundException('Authenticated user not found');

      customer = await this.prisma.$transaction(async (tx) => {
        const year = new Date().getUTCFullYear();
        const seq = await tx.customerSequence.upsert({
          where: { organizationId_year: { organizationId: user.organizationId, year } },
          update: { lastValue: { increment: 1 } },
          create: { organizationId: user.organizationId, year, lastValue: 1 },
        });
        const customerCode = `FRM-CUS-${year}-${String(seq.lastValue).padStart(6, '0')}`;
        const firstName = (dbUser.firstName || dbUser.email.split('@')[0] || 'Customer').trim();
        const lastName = dbUser.lastName?.trim() || null;
        const displayName = [firstName, lastName].filter(Boolean).join(' ') || firstName;
        return tx.customer.create({
          data: {
            organizationId: user.organizationId,
            userId: user.id,
            customerCode,
            customerType: 'REGISTERED',
            firstName,
            lastName,
            displayName,
            primaryEmail: dbUser.email.toLowerCase(),
            emailVerified: Boolean(dbUser.emailVerifiedAt),
            source: 'ACCOUNT_PORTAL',
            activities: {
              create: {
                eventType: 'customer.linked',
                summary: `Registered account linked to ${customerCode}`,
                referenceType: 'CUSTOMER',
                referenceId: customerCode,
                actorId: user.id,
              },
            },
          },
        });
      });
    }
    return customer;
  }

  // ---- Profile (Explicit safe response DTO — never exposes risk/notes/cost) ----
  async getProfile(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    return {
      customerCode: c.customerCode,
      firstName: c.firstName,
      lastName: c.lastName,
      displayName: c.displayName,
      email: c.primaryEmail,
      emailVerified: c.emailVerified,
      phone: c.primaryPhone,
      phoneVerified: c.phoneVerified,
      city: c.city,
      province: c.province,
      preferredLanguage: c.preferredLanguage,
      preferredSize: c.preferredSize,
      preferredCategory: c.preferredCategory,
      preferredFabric: c.preferredFabric,
      preferredPayment: c.preferredPayment,
      marketingEmailConsent: c.marketingEmailConsent,
      marketingSmsConsent: c.marketingSmsConsent,
      version: c.version,
    };
  }

  async updateProfile(
    user: AuthenticatedUser,
    body: { firstName?: string; lastName?: string; phone?: string; city?: string; province?: string; preferredLanguage?: string },
  ) {
    const c = await this.resolveOwnCustomer(user);
    const firstName = body.firstName?.trim() || c.firstName;
    const lastName = body.lastName !== undefined ? (body.lastName.trim() || null) : c.lastName;
    const primaryPhone = body.phone !== undefined
      ? (body.phone.trim() ? normalizePakistanPhone(body.phone) : null)
      : c.primaryPhone;
    const updated = await this.prisma.customer.update({
      where: { id: c.id },
      data: {
        firstName,
        lastName,
        displayName: [firstName, lastName].filter(Boolean).join(' '),
        primaryPhone,
        city: body.city !== undefined ? (body.city.trim() || null) : c.city,
        province: body.province !== undefined ? (body.province.trim() || null) : c.province,
        preferredLanguage: body.preferredLanguage ?? c.preferredLanguage,
        version: { increment: 1 },
      },
    });
    return {
      customerCode: updated.customerCode,
      firstName: updated.firstName,
      lastName: updated.lastName,
      displayName: updated.displayName,
      phone: updated.primaryPhone,
      city: updated.city,
      province: updated.province,
      version: updated.version,
    };
  }

  // ---- Addresses (Atomic default-address switch) ----
  async listAddresses(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    return this.prisma.customerAddress.findMany({
      where: { customerId: c.id },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async addAddress(
    user: AuthenticatedUser,
    body: { label?: string; fullName: string; phone: string; province?: string; city: string; area?: string; postalCode?: string; streetLine: string; landmark?: string; isDefault?: boolean },
  ) {
    if (!body.fullName?.trim() || !body.phone?.trim() || !body.city?.trim() || !body.streetLine?.trim()) {
      throw new BadRequestException('Full name, phone, city, and street address are required.');
    }
    const c = await this.resolveOwnCustomer(user);
    return this.prisma.$transaction(async (tx) => {
      if (body.isDefault) {
        await tx.$queryRaw`SELECT id FROM cust_customers WHERE id = ${c.id} FOR UPDATE`;
        await tx.customerAddress.updateMany({ where: { customerId: c.id }, data: { isDefault: false } });
      }
      return tx.customerAddress.create({
        data: {
          customerId: c.id,
          label: body.label ?? 'Home',
          fullName: body.fullName.trim(),
          phone: normalizePakistanPhone(body.phone),
          province: body.province ?? null,
          city: body.city.trim(),
          area: body.area ?? null,
          postalCode: body.postalCode ?? null,
          streetLine: body.streetLine.trim(),
          landmark: body.landmark ?? null,
          isDefault: Boolean(body.isDefault),
        },
      });
    });
  }

  async deleteAddress(user: AuthenticatedUser, addressId: string) {
    const c = await this.resolveOwnCustomer(user);
    const res = await this.prisma.customerAddress.deleteMany({
      where: { id: addressId, customerId: c.id },
    });
    if (res.count === 0) throw new NotFoundException('Address not found');
    return { deleted: true };
  }

  // ---- Preferences (MySQL-persisted, source=EXPLICIT) ----
  async getPreferences(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    const prefs = await this.prisma.customerPreference.findMany({ where: { customerId: c.id } });
    return {
      preferredSize: c.preferredSize ?? 'M',
      preferredFabric: c.preferredFabric ?? 'Cotton',
      preferredCategory: c.preferredCategory ?? null,
      preferredFit: prefs.find((p) => p.prefType === 'FIT')?.prefValue ?? 'REGULAR',
      colors: prefs.filter((p) => p.prefType === 'COLOR').map((p) => p.prefValue),
      fabrics: prefs.filter((p) => p.prefType === 'FABRIC').map((p) => p.prefValue),
    };
  }

  async savePreferences(
    user: AuthenticatedUser,
    body: { preferredSize?: string; preferredFit?: string; colors?: string[]; fabrics?: string[] },
  ) {
    const c = await this.resolveOwnCustomer(user);
    await this.prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: c.id },
        data: {
          preferredSize: body.preferredSize ?? c.preferredSize,
          preferredFabric: body.fabrics?.[0] ?? c.preferredFabric,
        },
      });
      await tx.customerPreference.deleteMany({
        where: { customerId: c.id, source: 'EXPLICIT', prefType: { in: ['COLOR', 'FABRIC', 'FIT'] } },
      });
      const rows: Array<{ customerId: string; prefType: string; prefValue: string; source: string; score: number }> = [];
      if (body.preferredFit) rows.push({ customerId: c.id, prefType: 'FIT', prefValue: body.preferredFit, source: 'EXPLICIT', score: 1 });
      for (const col of body.colors ?? []) rows.push({ customerId: c.id, prefType: 'COLOR', prefValue: col, source: 'EXPLICIT', score: 1 });
      for (const fab of body.fabrics ?? []) rows.push({ customerId: c.id, prefType: 'FABRIC', prefValue: fab, source: 'EXPLICIT', score: 1 });
      if (rows.length > 0) await tx.customerPreference.createMany({ data: rows });
    });
    return this.getPreferences(user);
  }

  // ---- Voluntary Measurements (Canonical CM storage) ----
  async listMeasurements(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    const rows = await this.prisma.customerMeasurement.findMany({ where: { customerId: c.id } });
    return rows.map((m) => ({
      id: m.id,
      category: m.category,
      preferredFit: m.preferredFit,
      chestCm: m.chestCm ? Number(m.chestCm) : null,
      waistCm: m.waistCm ? Number(m.waistCm) : null,
      shoulderCm: m.shoulderCm ? Number(m.shoulderCm) : null,
      hipCm: m.hipCm ? Number(m.hipCm) : null,
      lengthCm: m.lengthCm ? Number(m.lengthCm) : null,
      updatedAt: m.updatedAt,
    }));
  }

  async saveMeasurement(
    user: AuthenticatedUser,
    body: { category?: string; preferredFit?: string; unit?: 'CM' | 'IN'; chest?: number; waist?: number; shoulder?: number; hip?: number; length?: number },
  ) {
    const c = await this.resolveOwnCustomer(user);
    const unit = body.unit ?? 'CM';
    const category = (body.category || 'T-SHIRTS').toUpperCase();
    const data = {
      preferredFit: body.preferredFit ?? 'REGULAR',
      chestCm: body.chest ? toCanonicalCm(body.chest, unit) : null,
      waistCm: body.waist ? toCanonicalCm(body.waist, unit) : null,
      shoulderCm: body.shoulder ? toCanonicalCm(body.shoulder, unit) : null,
      hipCm: body.hip ? toCanonicalCm(body.hip, unit) : null,
      lengthCm: body.length ? toCanonicalCm(body.length, unit) : null,
    };
    return this.prisma.customerMeasurement.upsert({
      where: { customerId_category: { customerId: c.id, category } },
      update: data,
      create: { customerId: c.id, category, ...data },
    });
  }

  async deleteMeasurement(user: AuthenticatedUser, id: string) {
    const c = await this.resolveOwnCustomer(user);
    const res = await this.prisma.customerMeasurement.deleteMany({
      where: { id, customerId: c.id },
    });
    if (res.count === 0) throw new NotFoundException('Measurement profile not found');
    return { deleted: true };
  }

  // ---- Privacy & Consents (Append-only audit trail) ----
  async getConsents(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    const history = await this.prisma.customerConsentHistory.findMany({
      where: { customerId: c.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
    return {
      marketingEmailConsent: c.marketingEmailConsent,
      marketingSmsConsent: c.marketingSmsConsent,
      history,
    };
  }

  async updateConsent(
    user: AuthenticatedUser,
    body: { channel: 'EMAIL' | 'SMS'; granted: boolean },
  ) {
    const c = await this.resolveOwnCustomer(user);
    await this.prisma.$transaction(async (tx) => {
      if (body.channel === 'EMAIL') {
        await tx.customer.update({ where: { id: c.id }, data: { marketingEmailConsent: body.granted } });
      }
      if (body.channel === 'SMS') {
        await tx.customer.update({ where: { id: c.id }, data: { marketingSmsConsent: body.granted } });
      }
      await tx.customerConsentHistory.create({
        data: {
          customerId: c.id,
          channel: body.channel,
          purpose: 'MARKETING',
          granted: body.granted,
          source: 'CUSTOMER_PORTAL',
          actorId: user.id,
        },
      });
    });
    return this.getConsents(user);
  }

  // ---- Customer Orders, Returns & Store Credit ----
  async getOwnOrders(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    if (!c.primaryPhone) return [];
    const rows = await this.prisma.order.findMany({
      where: { organizationId: user.organizationId, customerPhone: c.primaryPhone },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        orderNumber: true,
        orderStatus: true,
        shipmentStatus: true,
        paymentStatus: true,
        grandTotal: true,
        trackingToken: true,
        createdAt: true,
      },
    });
    return rows.map((o) => ({ ...o, grandTotal: Number(o.grandTotal) }));
  }

  async getOwnStoreCredit(user: AuthenticatedUser) {
    const c = await this.resolveOwnCustomer(user);
    if (!c.primaryPhone) return { balance: 0, ledger: [] };
    const acct = await this.prisma.storeCreditAccount.findUnique({
      where: { organizationId_customerPhone: { organizationId: user.organizationId, customerPhone: c.primaryPhone } },
      include: { ledger: { orderBy: { createdAt: 'desc' }, take: 30 } },
    });
    return acct
      ? { balance: Number(acct.balance), ledger: acct.ledger.map((l) => ({ ...l, amount: Number(l.amount), balanceAfter: Number(l.balanceAfter) })) }
      : { balance: 0, ledger: [] };
  }
}
