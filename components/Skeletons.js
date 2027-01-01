export function CardSkeleton() {
  return (
    <div className="w-full">
      <div className="shimmer aspect-[2/3] rounded-lg" />
      <div className="shimmer mt-2.5 h-3 w-4/5 rounded" />
      <div className="shimmer mt-2 h-2.5 w-2/5 rounded" />
    </div>
  )
}
export function GridSkeleton({ n = 12, cols = 'sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6' }) {
  return (
    <div className={'grid grid-cols-2 gap-x-3 gap-y-5 ' + cols}>
      {Array.from({ length: n }).map((_, i) => <CardSkeleton key={i} />)}
    </div>
  )
}
export function RowSkeleton() {
  return (
    <div>
      <div className="shimmer mb-3 h-5 w-40 rounded" />
      <div className="flex gap-3 overflow-hidden">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="w-[132px] shrink-0 sm:w-[156px]"><CardSkeleton /></div>)}
      </div>
    </div>
  )
}
export function HeroSkeleton() {
  return <div className="spotlight shimmer h-[clamp(360px,40vw,480px)] w-full rounded-xl" />
}
export function ListSkeleton({ n = 6 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: n }).map((_, i) => <div key={i} className="shimmer h-[72px] rounded-lg" />)}
    </div>
  )
}
