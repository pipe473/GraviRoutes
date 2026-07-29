import RouteEditor from "@/components/admin/RouteEditor";

type Props = { params: Promise<{ id: string }> };

export default async function AdminRouteDetailPage({ params }: Props) {
  const { id } = await params;
  return <RouteEditor routeId={id} />;
}
