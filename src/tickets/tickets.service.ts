import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { TicketStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssignTicketDto } from './dto/assign-ticket.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketDto } from './dto/query-ticket.dto';
import { UpdateStatusDto } from './dto/update-status.dto';

const ALLOWED_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  [TicketStatus.OPEN]: [TicketStatus.ASSIGNED],
  [TicketStatus.ASSIGNED]: [TicketStatus.IN_PROGRESS],
  [TicketStatus.IN_PROGRESS]: [TicketStatus.RESOLVED],
  [TicketStatus.RESOLVED]: [TicketStatus.CLOSED],
  [TicketStatus.CLOSED]: [],
};

@Injectable()
export class TicketsService {
  constructor(private readonly prisma: PrismaService) {}

  private generateTicketNumber(): string {
    const ts = Date.now().toString(36).toUpperCase();
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `TKT-${ts}-${rand}`;
  }

  async create(dto: CreateTicketDto, userId: string) {
    const ticket = await this.prisma.ticket.create({
      data: {
        ticketNumber: this.generateTicketNumber(),
        title: dto.title,
        description: dto.description,
        category: dto.category,
        priority: dto.priority,
        createdById: userId,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        action: 'TICKET_CREATED',
        details: { ticketNumber: ticket.ticketNumber, title: ticket.title },
        ticketId: ticket.id,
        userId,
      },
    });

    return ticket;
  }

  async findAll(userId: string, role: UserRole, query: QueryTicketDto) {
    const where: any = {};

    if (role === UserRole.USER) {
      where.createdById = userId;
    } else if (role === UserRole.HELPDESK) {
      where.assignedToId = userId;
    }

    if (query.search) {
      where.OR = [
        { title: { contains: query.search, mode: 'insensitive' } },
        { ticketNumber: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    if (query.status) {
      where.status = query.status;
    }

    if (query.assignedToId && role === UserRole.ADMIN) {
      where.assignedToId = query.assignedToId;
    }

    return this.prisma.ticket.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { comments: true, attachments: true },
        },
      },
    });
  }

  async findOne(id: string, userId: string, role: UserRole) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        comments: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        attachments: true,
        _count: {
          select: { comments: true, attachments: true },
        },
      },
    });

    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    if (role === UserRole.USER && ticket.createdById !== userId) {
      throw new NotFoundException('Ticket not found');
    }
    if (role === UserRole.HELPDESK && ticket.assignedToId !== userId) {
      throw new NotFoundException('Ticket not found');
    }

    return ticket;
  }

  async updateStatus(id: string, dto: UpdateStatusDto, userId: string, role: UserRole) {
    const ticket = await this.prisma.ticket.findUnique({ where: { id } });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    if (role === UserRole.USER) {
      throw new NotFoundException('Ticket not found');
    }
    if (role === UserRole.HELPDESK && ticket.assignedToId !== userId) {
      throw new NotFoundException('Ticket not found');
    }

    const allowed = ALLOWED_TRANSITIONS[ticket.status];
    if (!allowed.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition from ${ticket.status} to ${dto.status}`,
      );
    }

    const data: any = { status: dto.status };
    if (dto.status === TicketStatus.RESOLVED) data.resolvedAt = new Date();
    if (dto.status === TicketStatus.CLOSED) data.closedAt = new Date();

    const updated = await this.prisma.ticket.update({
      where: { id },
      data,
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        comments: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        attachments: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        action: 'STATUS_CHANGED',
        details: {
          from: ticket.status,
          to: dto.status,
          ticketNumber: ticket.ticketNumber,
        },
        ticketId: id,
        userId,
      },
    });

    if (ticket.createdById !== userId) {
      await this.prisma.notification.create({
        data: {
          type: 'STATUS_CHANGED',
          title: 'Ticket status updated',
          message: `Ticket "${ticket.title}" changed from ${ticket.status} to ${dto.status}`,
          userId: ticket.createdById,
          ticketId: id,
        },
      });
    }

    return updated;
  }

  async assign(id: string, dto: AssignTicketDto, adminId: string) {
    const ticket = await this.prisma.ticket.findUnique({ where: { id } });
    if (!ticket) {
      throw new NotFoundException('Ticket not found');
    }

    const helpdesk = await this.prisma.user.findUnique({
      where: { id: dto.assignedToId },
    });
    if (!helpdesk || helpdesk.role !== UserRole.HELPDESK) {
      throw new BadRequestException('User must have HELPDESK role');
    }

    const updated = await this.prisma.ticket.update({
      where: { id },
      data: {
        assignedToId: dto.assignedToId,
        status: TicketStatus.ASSIGNED,
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        assignedTo: {
          select: { id: true, name: true, email: true },
        },
        comments: {
          include: {
            user: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        attachments: true,
      },
    });

    await this.prisma.activityLog.create({
      data: {
        action: 'TICKET_ASSIGNED',
        details: {
          assignedTo: helpdesk.name,
          assignedToId: helpdesk.id,
          ticketNumber: ticket.ticketNumber,
        },
        ticketId: id,
        userId: adminId,
      },
    });

    if (ticket.createdById !== adminId) {
      await this.prisma.notification.create({
        data: {
          type: 'TICKET_ASSIGNED',
          title: 'Helpdesk assigned to your ticket',
          message: `${helpdesk.name} has been assigned to "${ticket.title}"`,
          userId: ticket.createdById,
          ticketId: id,
        },
      });
    }

    await this.prisma.notification.create({
      data: {
        type: 'TICKET_ASSIGNED',
        title: 'New ticket assigned to you',
        message: `Ticket "${ticket.title}" has been assigned to you`,
        userId: helpdesk.id,
        ticketId: id,
      },
    });

    return updated;
  }
}
