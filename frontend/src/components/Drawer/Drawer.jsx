import { Drawer as HeroDrawer } from '@heroui/react'

export default function Drawer({
  isOpen,
  onOpenChange,
  title,
  description,
  children,
  footer,
  placement = 'right',
  className = '',
  bodyClassName = '',
}) {
  return (
    <HeroDrawer isOpen={isOpen} onOpenChange={onOpenChange}>
      <HeroDrawer.Backdrop>
        <HeroDrawer.Content placement={placement}>
          <HeroDrawer.Dialog className={className}>
            <HeroDrawer.Header className="pe-10">
              <HeroDrawer.Heading className="text-lg font-bold tracking-tight">
                {title}
              </HeroDrawer.Heading>
              {description ? (
                <p className="text-sm text-foreground/50">{description}</p>
              ) : null}
            </HeroDrawer.Header>
            <HeroDrawer.Body className={bodyClassName}>{children}</HeroDrawer.Body>
            {footer ? <HeroDrawer.Footer>{footer}</HeroDrawer.Footer> : null}
            <HeroDrawer.CloseTrigger />
          </HeroDrawer.Dialog>
        </HeroDrawer.Content>
      </HeroDrawer.Backdrop>
    </HeroDrawer>
  )
}
