using Xunit;

namespace TabuaMare.Tests;

public sealed class YearTests
{
    [Theory]
    [InlineData(null)]
    [InlineData(2025)]
    public async Task SendsYearOnlyWhenRequested(int? year)
    {
        var requests = new List<Uri>();
        using var client = ClientFactory.Create(new FakeHandler(request =>
        {
            requests.Add(request.RequestUri!);
            return FakeHandler.Json("""{"data":[{"id":"pb01","year":2025}],"total":1}""");
        }));

        await client.GetHarborsByStateAsync("pb", year);
        await client.GetHarborsAsync(["pb01", "pe01"], year);
        var harbor = await client.GetHarborAsync("pb01", year);
        Assert.Equal(2025, harbor.Year);
        await client.GetTideTableAsync("pb01", 1, [1, 2], year);
        await client.GetTideTableForMonthAsync("pb01", 1, year);
        await client.GetNearestHarborByStateAsync("pb", -7.11509, -34.864, year);
        await client.GetNearestHarborAsync(-7.11509, -34.864, year);
        await client.GetGeoTideTableAsync(-7.11509, -34.864, "pb", 1, [1], year);

        const string coordinates = "[-7.115090,-34.864000]";
        var paths = new[]
        {
            "/harbor_names/pb",
            "/harbors/[pb01,pe01]",
            "/harbors/[pb01]",
            "/tabua-mare/pb01/1/[1,2]",
            "/tabua-mare/pb01/1/[1-31]",
            "/nearested-harbor/pb/" + coordinates,
            "/nearest-harbor-independent-state/" + coordinates,
            "/geo-tabua-mare/" + coordinates + "/pb/1/[1]",
        };

        Assert.Equal(paths.Select(path => "/api/v2" + path),
            requests.Select(uri => Uri.UnescapeDataString(uri.AbsolutePath)));
        Assert.All(requests, uri => Assert.Equal(year is null ? "" : "?year=2025", uri.Query));
    }

    [Fact]
    public async Task PreservesExistingPositionalDefaultCancellationToken()
    {
        using var client = ClientFactory.Create(new FakeHandler(request =>
        {
            Assert.Equal("", request.RequestUri!.Query);
            return FakeHandler.Json("""{"data":[{"id":"pb01"}],"total":1}""");
        }));

        await client.GetHarborAsync("pb01", default);
    }

    [Fact]
    public async Task RejectsYearsBefore2024WithoutMakingARequest()
    {
        using var client = ClientFactory.Create(new FakeHandler(_ => throw new InvalidOperationException()));

        await Assert.ThrowsAsync<TabuaMareValidationException>(
            () => client.GetHarborAsync("pb01", year: 2023));
    }
}
