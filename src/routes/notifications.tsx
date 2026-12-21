import { createFileRoute, redirect, useRouter } from '@tanstack/react-router';
import { Bell, CheckCheck, Film, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { PageTitle } from '@/components/AppTitle';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ProgressiveImage } from '@/components/ui/progressive-image';
import { cn } from '@/lib/utils';
import {
    listNotifications,
    markAllNotificationsRead,
    markNotificationRead,
    type AppNotification,
} from '@/server/notifications';

export const Route = createFileRoute('/notifications')({
    beforeLoad: ({ context, location }) => {
        if (!context.user) {
            throw redirect({ to: '/sign-in', search: { redirectTo: location.href } });
        }
    },
    loader: async () => listNotifications(),
    component: NotificationsPage,
});

function notifySidebarChanged() {
    window.dispatchEvent(new Event('ay-movies:notifications-changed'));
}

function NotificationCard({ item, busy, onRead }: {
    item: AppNotification;
    busy: boolean;
    onRead: (id: string) => Promise<void>;
}) {
    const isUnread = !item.readAt;

    const { movieTitle, href } = item;
    const reviewPrefix = `${movieTitle}: `;
    const preview = movieTitle && item.body?.startsWith(reviewPrefix)
        ? item.body.slice(reviewPrefix.length)
        : item.body;
    const heading = movieTitle || item.title;
    const description = movieTitle ? item.title : preview;

    return (
        <Card className={cn(
            'relative flex-row items-center gap-3 p-3 shadow-sm',
            href && 'transition-colors hover:border-primary/70 focus-within:ring-2 focus-within:ring-primary',
            isUnread && 'border-primary/45 bg-card-active pr-14',
        )}>
            <ProgressiveImage
                src={item.imageUrl ?? undefined}
                alt=""
                loading="lazy"
                wrapperClassName={cn(
                    'shrink-0 rounded-full bg-secondary text-badge-foreground',
                    movieTitle ? 'h-[90px] w-[60px] rounded-md' : 'size-12',
                    isUnread && 'bg-primary/15 text-primary',
                )}
                className="object-cover"
                fallback={(
                    <span className="grid size-full place-items-center">
                        {movieTitle ? <Film className="size-5"/> : <Bell className="size-5"/>}
                    </span>
                )}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere">
                <h2 className="text-base font-semibold leading-tight">
                    {href ? (
                        <a
                            href={href}
                            className="after:absolute after:inset-0 after:rounded-lg"
                            onClick={(event) => {
                                if (!isUnread || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                                event.preventDefault();
                                if (!busy) void onRead(item.id).finally(() => window.location.assign(href));
                            }}
                        >
                            {heading}
                        </a>
                    ) : heading}
                </h2>
                {description ? <p className="text-sm leading-snug text-foreground/80">{description}</p> : null}
                {movieTitle && item.type !== 'NEW_MOVIE' && preview ? (
                    <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">{preview}</p>
                ) : null}
                <time dateTime={item.createdAt} className="text-xs text-muted-foreground">{item.createdAtLabel}</time>
            </div>
            {isUnread ? (
                <>
                    <span className="pointer-events-none absolute right-5 top-4 size-2 rounded-full bg-primary">
                        <span className="sr-only">Не прочитано</span>
                    </span>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-0.5 bottom-1 z-10 size-11 text-foreground/75 disabled:pointer-events-auto [&_svg]:size-5"
                        aria-label={`Отметить как прочитанное: ${heading}`}
                        title="Отметить как прочитанное"
                        disabled={busy}
                        onClick={() => void onRead(item.id)}
                    >
                        {busy ? <Loader2 className="animate-spin"/> : <CheckCheck/>}
                    </Button>
                </>
            ) : null}
        </Card>
    );
}

function NotificationsPage() {
    const notifications = Route.useLoaderData();
    const router = useRouter();
    const [ busyId, setBusyId ] = useState<string | null>(null);
    const [ isMarkingAll, setIsMarkingAll ] = useState(false);
    const unreadCount = notifications.filter((item) => !item.readAt).length;

    const handleRead = async (notificationId: string) => {
        setBusyId(notificationId);
        try {
            const result = await markNotificationRead({ data: { notificationId } });
            if (!result.ok) toast.error(result.error);
            await router.invalidate();
            notifySidebarChanged();
        } catch {
            toast.error('Не удалось обновить уведомление');
        } finally {
            setBusyId(null);
        }
    };

    const handleReadAll = async () => {
        setIsMarkingAll(true);
        try {
            const result = await markAllNotificationsRead();
            if (!result.ok) toast.error(result.error);
            await router.invalidate();
            notifySidebarChanged();
        } catch {
            toast.error('Не удалось обновить уведомления');
        } finally {
            setIsMarkingAll(false);
        }
    };

    return (
        <div className="flex flex-col gap-3">
            <PageTitle title={unreadCount ? `Уведомления (${unreadCount})` : 'Уведомления'}/>
            <div className="flex flex-wrap justify-end gap-3">
                {unreadCount ? (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isMarkingAll}
                        onClick={handleReadAll}
                    >
                        {isMarkingAll ? <Loader2 className="animate-spin"/> : <CheckCheck/>}
                        Прочитать всё
                    </Button>
                ) : null}
            </div>

            {notifications.length === 0 ? (
                <p className="py-16 text-center text-sm text-muted-foreground">
                    Уведомлений пока нет.
                </p>
            ) : (
                <div className="flex flex-col gap-2">
                    {notifications.map((item) => (
                        <NotificationCard
                            key={item.id}
                            item={item}
                            busy={busyId === item.id}
                            onRead={handleRead}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}
