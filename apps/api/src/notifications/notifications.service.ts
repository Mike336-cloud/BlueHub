import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { buildPaginatedResponse, PaginatedResponse, PaginationQueryDto } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';

export interface NotificationItemView {
  id: string;
  type: string;
  title: string;
  body: string;
  readAt: Date | null;
  metadata: Prisma.JsonValue | null;
  createdAt: Date;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listMine(
    userId: string,
    query: PaginationQueryDto,
  ): Promise<PaginatedResponse<NotificationItemView> & { unreadCount: number }> {
    const skip = (query.page - 1) * query.limit;
    const where = { userId };

    const [items, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: query.limit,
        select: {
          id: true,
          type: true,
          title: true,
          body: true,
          readAt: true,
          metadata: true,
          createdAt: true,
        },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, readAt: null } }),
    ]);

    return {
      ...buildPaginatedResponse(items, total, query.page, query.limit),
      unreadCount,
    };
  }

  async markRead(userId: string, notificationId: string): Promise<{ read: boolean }> {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
      select: { id: true, readAt: true },
    });
    if (!existing) {
      throw new NotFoundException('Notification not found.');
    }
    if (!existing.readAt) {
      await this.prisma.notification.update({
        where: { id: notificationId },
        data: { readAt: new Date() },
      });
    }
    return { read: true };
  }

  async markAllRead(userId: string): Promise<{ updatedCount: number }> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updatedCount: result.count };
  }
}

