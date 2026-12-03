namespace Teammy.Application.Common.Interfaces;

public interface IAccountSessionNotifier
{
    void Disconnect(Guid userId);
}
