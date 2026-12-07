import { beforeEach, describe, expect, it, vi } from "vitest";
import qlsxApiClient from "@/services/api/qlsxApiClient";
import { standardProductAreaService } from "@/services/standardProductAreaService";

describe("standardProductAreaService (QLSX Version 17 GUID)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  const areaId = "a7ec2f19-9b53-4ca7-8630-d15fe9e4a212";

  it("calls /standard-product-areas endpoints via qlsxApiClient", async () => {
    const getSpy = vi
      .spyOn(qlsxApiClient, "get")
      .mockResolvedValueOnce({ data: [] } as never)
      .mockResolvedValueOnce({ data: null } as never)
      .mockResolvedValueOnce({
        data: { id: areaId, standard_area: "1.2500", is_selected: true },
      } as never)
      .mockResolvedValueOnce({
        data: { id: areaId, standard_area: "1.2500", is_selected: true },
      } as never);
    const postSpy = vi
      .spyOn(qlsxApiClient, "post")
      .mockResolvedValue({ data: { id: areaId } } as never);
    const putSpy = vi
      .spyOn(qlsxApiClient, "put")
      .mockResolvedValue({ data: { id: areaId } } as never);
    const deleteSpy = vi
      .spyOn(qlsxApiClient, "delete")
      .mockResolvedValue({ status: 200, data: { message: "Deleted" } } as never);

    await standardProductAreaService.listAll();
    const selectedNull = await standardProductAreaService.getSelected();
    expect(selectedNull).toBeNull();
    const selectedRec = await standardProductAreaService.getSelected();
    expect(selectedRec?.id).toBe(areaId);
    await standardProductAreaService.getById(areaId);

    await standardProductAreaService.create({
      standard_area: 1.25,
      is_selected: false,
    });
    await standardProductAreaService.create({ standard_area: null });

    await standardProductAreaService.update(areaId, { standard_area: 1.5 });
    await standardProductAreaService.update(areaId, { is_selected: true });
    await standardProductAreaService.select(areaId);

    const delRes = await standardProductAreaService.remove(areaId);
    expect(delRes).toEqual({ message: "Deleted" });

    expect(getSpy).toHaveBeenNthCalledWith(1, "/standard-product-areas", {
      params: {},
    });
    expect(getSpy).toHaveBeenNthCalledWith(
      2,
      "/standard-product-areas/selected",
    );
    expect(getSpy).toHaveBeenNthCalledWith(
      3,
      "/standard-product-areas/selected",
    );
    expect(getSpy).toHaveBeenNthCalledWith(
      4,
      `/standard-product-areas/${areaId}`,
    );

    expect(postSpy).toHaveBeenNthCalledWith(1, "/standard-product-areas", {
      standard_area: 1.25,
      is_selected: false,
    });
    expect(postSpy).toHaveBeenNthCalledWith(2, "/standard-product-areas", {
      standard_area: null,
      is_selected: false,
    });

    expect(putSpy).toHaveBeenNthCalledWith(
      1,
      `/standard-product-areas/${areaId}`,
      { standard_area: 1.5 },
    );
    expect(putSpy).toHaveBeenNthCalledWith(
      2,
      `/standard-product-areas/${areaId}`,
      { is_selected: true },
    );
    expect(putSpy).toHaveBeenNthCalledWith(
      3,
      `/standard-product-areas/${areaId}/select`,
    );
    expect(putSpy.mock.calls[2]).toHaveLength(1);

    expect(deleteSpy).toHaveBeenCalledWith(`/standard-product-areas/${areaId}`);
  });
});
