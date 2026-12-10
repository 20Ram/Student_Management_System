using System;
using System.Collections.Generic;
using CrudOperation.Service;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace CrudOperation.Tests;

public class InstitutionClockTests
{
    [Fact]
    public void Uses_configured_institution_timezone_for_today()
    {
        var configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Institution:TimeZoneId"] = "UTC"
            })
            .Build();

        var clock = new InstitutionClock(configuration);

        Assert.Equal(DateOnly.FromDateTime(DateTime.UtcNow), clock.Today);
        Assert.Equal("UTC", clock.TimeZoneId);
    }
}
